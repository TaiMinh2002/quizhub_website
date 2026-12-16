-- Allow concurrent submissions while preserving the host's exclusive round transition.
-- Receipt time comes from the database statement, before waiting on room locks.
create function private.lock_live_room(p_room_id uuid,p_actor uuid,p_join boolean,p_answer boolean)
returns private.live_rooms language plpgsql security definer set search_path='' as $$
declare v_room private.live_rooms;
begin
  select * into v_room from private.live_rooms where id=p_room_id;
  if not found or (not p_join and v_room.host_id<>p_actor and not private.is_live_member(p_room_id,p_actor))
  then raise exception 'NOT_FOUND'; end if;
  -- Match the existing actor -> quiz access lock order.
  perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended('actor-access:'||x.id::text,0))
    from (select p_actor as id union select v_room.host_id) x order by x.id;
  perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended('quiz-access:'||v_room.quiz_id::text,0));
  perform private.require_active();
  if p_answer then
    select * into v_room from private.live_rooms where id=p_room_id for share;
  else
    select * into v_room from private.live_rooms where id=p_room_id for update;
  end if;
  if not found or v_room.expires_at<=clock_timestamp() or not private.live_room_available(v_room)
  then raise exception 'NOT_FOUND'; end if;
  return v_room;
end;
$$;

revoke all on function private.lock_live_room(uuid,uuid,boolean,boolean) from public,anon,authenticated;
create or replace function private.lock_live_room(p_room_id uuid,p_actor uuid,p_join boolean default false)
returns private.live_rooms language sql security definer set search_path='' as $$
  select private.lock_live_room(p_room_id,p_actor,p_join,false);
$$;

create or replace function public.answer_live_question(p_room_id uuid,p_position integer,p_response jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_received_at timestamptz:=statement_timestamp();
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
  if p_position is distinct from v_room.position or v_room.phase<>'question' or v_room.deadline<=v_received_at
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

-- Keep the existing Postgres Changes publication for clients on the previous build.
-- Broadcast is a refresh hint only. The room RPC still authorizes the current data.
create function private.broadcast_live_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform realtime.send(jsonb_build_object('revision',new.revision),
    'room_changed','live-room:v2:'||new.room_id::text,true);
  return new;
end;
$$;
revoke all on function private.broadcast_live_revision() from public,anon,authenticated;

do $$ begin
  if to_regnamespace('realtime') is null then return; end if;
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null
    or to_regprocedure('realtime.topic()') is null
    or to_regclass('realtime.messages') is null
  then raise exception 'Supabase Realtime Broadcast is required'; end if;

  create policy quizhub_live_room_broadcast on realtime.messages for select to authenticated
  using (
    extension='broadcast'
    and case when (select realtime.topic()) ~ '^live-room:v2:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then public.can_read_live_signal(split_part((select realtime.topic()),':',3)::uuid)
      else false end
  );
  create trigger live_room_broadcast after update of revision on public.live_room_signals
    for each row when (old.revision is distinct from new.revision)
    execute function private.broadcast_live_revision();
end $$;
