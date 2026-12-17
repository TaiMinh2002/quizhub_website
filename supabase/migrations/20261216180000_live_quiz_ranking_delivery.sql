-- Use the same scoring and deterministic tie order for RPC and Broadcast.
create function private.live_ranked_members(p_room_id uuid)
returns table(user_id uuid,joined_at timestamptz,name text,score bigint)
language sql stable set search_path='' as $$
  select m.user_id,m.joined_at,p.display_name,coalesce(sum(a.points),0)
  from private.live_members m join public.profiles p on p.id=m.user_id and p.status='active'
  left join private.live_answers a on a.room_id=m.room_id and a.user_id=m.user_id
  where m.room_id=p_room_id and private.is_live_member(p_room_id,m.user_id)
  group by m.user_id,m.joined_at,p.display_name;
$$;
revoke all on function private.live_ranked_members(uuid) from public,anon,authenticated;

create or replace function public.get_live_room(p_room_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_room private.live_rooms;
  v_version public.quiz_versions;
  v_item jsonb;
  v_ranking jsonb;
begin
  select * into v_room from private.live_rooms where id=p_room_id;
  if not found or not public.can_read_live_signal(p_room_id) then raise exception 'NOT_FOUND'; end if;
  select * into v_version from public.quiz_versions where id=v_room.version_id;
  if v_room.phase='question' then
    select jsonb_build_object('id',i.id,'type',i.type,'content',i.content_snapshot,'options',i.options_snapshot,
      'passage',g.passage_snapshot,'group_title',g.title,'response',a.response) into v_item
    from private.quiz_version_items i
    left join private.quiz_version_groups g on g.id=i.group_version_id
    left join private.live_answers a on a.room_id=p_room_id and a.user_id=v_actor and a.position=i.position
    where i.version_id=v_room.version_id and i.position=v_room.position;
  elsif v_room.phase in ('between','finished') then
    select coalesce(jsonb_agg(jsonb_build_object('name',r.name,'score',r.score,
      'you',r.user_id=v_actor) order by r.score desc,r.joined_at,r.user_id),'[]'::jsonb)
    into v_ranking from private.live_ranked_members(p_room_id) r;
  end if;
  return jsonb_build_object('id',v_room.id,'phase',v_room.phase,'position',v_room.position,'title',v_version.title,
    'revision',v_room.revision,'count',v_version.question_count,'deadline',v_room.deadline,
    'server_now',clock_timestamp(),'is_host',v_room.host_id=v_actor,
    'code',case when v_room.host_id=v_actor and v_room.phase='lobby' then v_room.code end,
    'member_count',(select count(*) from private.live_members where room_id=p_room_id),
    'item',v_item,'ranking',v_ranking);
end;
$$;

create or replace function private.broadcast_live_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if current_setting('quizhub.live_opening',true) is distinct from 'on'
    and current_setting('quizhub.live_ranking',true) is distinct from 'on' then
    perform realtime.send(jsonb_build_object('revision',new.revision),
      'room_changed','live-room:v2:'||new.room_id::text,true);
  end if;
  return new;
end;
$$;

-- Only the new host client opts into direct delivery. The shared channel
-- carries a revision hint; the private per-player channel carries the scores.
create function public.publish_live_ranking(p_room_id uuid,p_revision integer,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_room private.live_rooms:=private.lock_live_room(p_room_id,v_actor);
  v_rows jsonb;
  v_users uuid[];
  v_snapshot jsonb;
begin
  if v_room.host_id<>v_actor then raise exception 'FORBIDDEN'; end if;
  if p_action is null or p_action not in ('close','finish') then raise exception 'VALIDATION_ERROR'; end if;
  perform set_config('quizhub.live_ranking','on',true);
  perform public.change_live_round(p_room_id,p_revision,p_action);
  perform set_config('quizhub.live_ranking','off',true);
  select * into strict v_room from private.live_rooms where id=p_room_id;

  select coalesce(jsonb_agg(jsonb_build_object('name',r.name,'score',r.score)
      order by r.score desc,r.joined_at,r.user_id),'[]'::jsonb),
    array_agg(r.user_id order by r.score desc,r.joined_at,r.user_id)
  into v_rows,v_users from private.live_ranked_members(p_room_id) r;
  v_snapshot:=jsonb_build_object('revision',v_room.revision,'phase',v_room.phase,
    'position',v_room.position,'server_now',clock_timestamp(),'ranking',v_rows);
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    perform realtime.send(jsonb_build_object('revision',v_room.revision,'ranking',true),
      'room_changed','live-room:v2:'||p_room_id::text,true);
    perform realtime.send(v_snapshot||jsonb_build_object('you_index',player.position-1),
      'round_ranking','live-opening:'||p_room_id::text||':'||player.user_id,true)
    from unnest(v_users) with ordinality as player(user_id,position);
  end if;
  return v_snapshot||jsonb_build_object('you_index',null);
end;
$$;
revoke all on function public.publish_live_ranking(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.publish_live_ranking(uuid,integer,text) to authenticated;
