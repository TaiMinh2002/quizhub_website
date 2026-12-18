-- Protect room transitions without taking a shared tuple lock for every answer.
create or replace function private.lock_live_room(p_room_id uuid,p_actor uuid,p_join boolean,p_answer boolean)
returns private.live_rooms language plpgsql security definer set search_path='' as $$
declare
  v_room private.live_rooms;
  v_room_lock bigint:=pg_catalog.hashtextextended('live-room:'||p_room_id::text,0);
begin
  select * into v_room from private.live_rooms where id=p_room_id;
  if not found or (not p_join and v_room.host_id<>p_actor and not private.is_live_member(p_room_id,p_actor))
  then raise exception 'NOT_FOUND'; end if;
  perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended('actor-access:'||x.id::text,0))
    from (select p_actor as id union select v_room.host_id) x order by x.id;
  perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended('quiz-access:'||v_room.quiz_id::text,0));
  perform private.require_active();
  if p_answer then
    perform pg_catalog.pg_advisory_xact_lock_shared(v_room_lock);
    select * into v_room from private.live_rooms where id=p_room_id;
  else
    perform pg_catalog.pg_advisory_xact_lock(v_room_lock);
    select * into v_room from private.live_rooms where id=p_room_id for update;
  end if;
  if not found or v_room.expires_at<=clock_timestamp() or not private.live_room_available(v_room)
  then raise exception 'NOT_FOUND'; end if;
  return v_room;
end;
$$;

create or replace function public.publish_live_ranking(p_room_id uuid,p_revision integer,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_room private.live_rooms;
  v_pending jsonb;
begin
  if p_action is null or p_action not in ('close','finish') then raise exception 'VALIDATION_ERROR'; end if;
  perform set_config('quizhub.live_ranking','on',true);
  perform public.change_live_round(p_room_id,p_revision,p_action);
  perform set_config('quizhub.live_ranking','off',true);
  select * into strict v_room from private.live_rooms where id=p_room_id;
  if v_room.ranking_ready_at is null then
    return private.broadcast_live_ranking(v_room);
  end if;
  -- Everyone in the room can see these timing fields. Keep scores and answers off the shared channel.
  v_pending:=jsonb_build_object('phase','settling','revision',v_room.revision,
    'position',v_room.position,'server_now',clock_timestamp(),'settles_at',v_room.ranking_ready_at);
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    perform realtime.send(v_pending,'room_changed','live-room:v2:'||p_room_id::text,true);
  end if;
  return v_pending||jsonb_build_object('ranking',null,'you_index',null);
end;
$$;

create or replace function public.answer_live_question_with_receipt(p_body text,p_received_ms bigint,p_signature text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=auth.uid();
  v_now_ms bigint:=floor(extract(epoch from statement_timestamp())*1000);
  v_secret text;
  v_expected bytea;
  v_supplied bytea;
  v_payload jsonb;
  v_result jsonb;
  v_trace text;
begin
  if v_actor is null or p_body is null or octet_length(p_body)>4096
    or p_signature is null or p_signature !~ '^[0-9a-f]{64}$'
    or p_received_ms is null or p_received_ms>v_now_ms
  then raise exception 'LIVE_RECEIPT_INVALID'; end if;
  if to_regclass('vault.decrypted_secrets') is null
    or to_regprocedure('extensions.hmac(bytea,bytea,text)') is null
  then raise exception 'LIVE_RECEIPT_UNAVAILABLE'; end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets
    where name='quizhub_live_answer_receipt';
  if v_secret is null then raise exception 'LIVE_RECEIPT_UNAVAILABLE'; end if;
  v_expected:=extensions.hmac(
    convert_to('quizhub-live-v1'||chr(10)||p_received_ms||chr(10)||v_actor||chr(10)||p_body,'UTF8'),
    convert_to(v_secret,'UTF8'),'sha256');
  v_supplied:=decode(p_signature,'hex');
  if (select sum(get_byte(v_expected,i) # get_byte(v_supplied,i)) from generate_series(0,31) i)<>0
  then raise exception 'LIVE_RECEIPT_INVALID'; end if;
  if p_received_ms<v_now_ms-10000 then raise exception 'LIVE_RECEIPT_EXPIRED'; end if;
  v_payload:=p_body::jsonb;
  v_result:=private.submit_live_answer(
    (v_payload->>'p_room_id')::uuid,(v_payload->>'p_position')::integer,
    v_payload->'p_response',to_timestamp(p_received_ms/1000.0));
  v_trace:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-quizhub-trace';
  if v_trace ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    perform set_config('response.headers',jsonb_build_array(
      jsonb_build_object('X-QuizHub-dbStatementAt',v_now_ms::text),
      jsonb_build_object('X-QuizHub-dbFinishedAt',floor(extract(epoch from clock_timestamp())*1000)::bigint::text)
    )::text,true);
  end if;
  return v_result;
end;
$$;
