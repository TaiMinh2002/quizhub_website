-- Keep legitimate in-flight receipts when a burst queues at the API.
alter table private.live_rooms add column round_opened_at timestamptz;

create function private.stamp_live_round_open() returns trigger
language plpgsql set search_path='' as $$
begin
  new.round_opened_at:=clock_timestamp();
  return new;
end;
$$;
revoke all on function private.stamp_live_round_open() from public,anon,authenticated;
create trigger stamp_live_round_open before update of phase,position on private.live_rooms
for each row when (new.phase='question' and
  (old.phase is distinct from new.phase or old.position is distinct from new.position))
execute function private.stamp_live_round_open();

create or replace function private.submit_live_answer(p_room_id uuid,p_position integer,p_response jsonb,p_received_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_room private.live_rooms:=private.lock_live_room(p_room_id,v_actor,false,true);
  v_item private.quiz_version_items;
  v_key jsonb;
  v_existing jsonb;
  v_points integer;
begin
  if not private.is_live_member(p_room_id,v_actor)
  then raise exception 'FORBIDDEN'; end if;
  select response into v_existing from private.live_answers where room_id=p_room_id and user_id=v_actor and position=p_position;
  if found then
    if v_existing=p_response then return jsonb_build_object('position',p_position,'accepted',true); end if;
    raise exception 'LIVE_ANSWER_LOCKED';
  end if;
  if p_position is distinct from v_room.position or v_room.phase<>'question'
    or p_received_at<v_room.round_opened_at or v_room.deadline<=p_received_at
  then raise exception 'LIVE_ROUND_CLOSED'; end if;
  select * into strict v_item from private.quiz_version_items where version_id=v_room.version_id and position=p_position;
  select key_snapshot into strict v_key from private.quiz_version_keys where version_item_id=v_item.id;
  v_points:=case when private.score_live_response(v_item.type,v_item.options_snapshot,v_key,p_response) then v_item.points else 0 end;
  insert into private.live_answers values(p_room_id,v_actor,p_position,p_response,v_points)
    on conflict (room_id,user_id,position) do nothing;
  if not found then
    select response into strict v_existing from private.live_answers
      where room_id=p_room_id and user_id=v_actor and position=p_position;
    if v_existing<>p_response then raise exception 'LIVE_ANSWER_LOCKED'; end if;
  end if;
  return jsonb_build_object('position',p_position,'accepted',true);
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
  -- This transport bound does not extend the round deadline.
  if p_received_ms<v_now_ms-10000 then raise exception 'LIVE_RECEIPT_EXPIRED'; end if;
  v_payload:=p_body::jsonb;
  return private.submit_live_answer(
    (v_payload->>'p_room_id')::uuid,(v_payload->>'p_position')::integer,
    v_payload->'p_response',to_timestamp(p_received_ms/1000.0));
end;
$$;
