-- The preview client opts in when the host opens a lobby. Existing clients
-- continue to receive a room revision and can fetch state through get_live_room.
create or replace function private.broadcast_live_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if current_setting('quizhub.live_opening',true) is distinct from 'on' then
    perform realtime.send(jsonb_build_object('revision',new.revision),
      'room_changed','live-room:v2:'||new.room_id::text,true);
  end if;
  return new;
end;
$$;

create function public.open_live_first_question(p_room_id uuid,p_revision integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_room private.live_rooms:=private.lock_live_room(p_room_id,v_actor);
  v_state jsonb;
  v_snapshot jsonb;
  v_can_push boolean;
begin
  if v_room.host_id<>v_actor then raise exception 'FORBIDDEN'; end if;
  if v_room.phase<>'lobby' then raise exception 'LIVE_ROUND_CHANGED'; end if;
  perform set_config('quizhub.live_opening','on',true);
  perform public.change_live_round(p_room_id,p_revision,'next');
  perform set_config('quizhub.live_opening','off',true);

  v_state:=public.get_live_room(p_room_id);
  v_snapshot:=jsonb_build_object(
    'revision',v_state->'revision','deadline',v_state->'deadline',
    'server_now',v_state->'server_now','item',v_state->'item');
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then
    return v_state;
  end if;
  v_can_push:=octet_length(v_snapshot::text)<=16384;
  perform realtime.send(jsonb_build_object('revision',v_state->'revision','opening',v_can_push),
    'room_changed','live-room:v2:'||p_room_id::text,true);
  if v_can_push then
    -- Re-evaluate membership and account status at send time. Channel join
    -- authorization alone may still be cached on an existing socket.
    perform realtime.send(v_snapshot,'first_question',
      'live-opening:'||p_room_id::text||':'||m.user_id::text,true)
    from private.live_members m
    join public.profiles p on p.id=m.user_id and p.status='active'
    where m.room_id=p_room_id and private.is_live_member(p_room_id,m.user_id);
  end if;
  return v_state;
end;
$$;
revoke all on function public.open_live_first_question(uuid,integer) from public,anon,authenticated;
grant execute on function public.open_live_first_question(uuid,integer) to authenticated;

do $$ begin
  if to_regnamespace('realtime') is null then return; end if;
  create policy quizhub_live_opening_broadcast on realtime.messages for select to authenticated
  using (
    extension='broadcast'
    and topic=(select realtime.topic())
    and case when topic ~ '^live-opening:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then split_part(topic,':',3)=(select auth.uid())::text
        and public.can_read_live_signal(split_part(topic,':',2)::uuid)
      else false end
  );
end $$;
