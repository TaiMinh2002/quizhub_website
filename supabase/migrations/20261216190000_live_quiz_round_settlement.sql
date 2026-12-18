alter table private.live_rooms
  add column round_closed_at timestamptz,
  add column ranking_ready_at timestamptz;

create or replace function public.change_live_round(p_room_id uuid,p_revision integer,p_action text)
returns void language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_room private.live_rooms:=private.lock_live_room(p_room_id,v_actor);
  -- Match the signed receipt's transport limit, without extending its scoring deadline.
  v_transport_window constant interval:=interval '10 seconds';
  v_count integer;
  v_now timestamptz:=clock_timestamp();
  v_cutoff timestamptz;
  v_ready_at timestamptz;
begin
  if v_room.host_id<>v_actor then raise exception 'FORBIDDEN'; end if;
  if p_revision is distinct from v_room.revision then raise exception 'REVISION_CONFLICT'; end if;
  if v_room.ranking_ready_at is not null then raise exception 'LIVE_RANKING_PENDING'; end if;
  select question_count into v_count from public.quiz_versions where id=v_room.version_id;
  if p_action='next' and v_room.phase in ('lobby','between') and v_room.position<v_count then
    if not exists(select 1 from private.live_members where room_id=p_room_id)
    then raise exception 'LIVE_ROOM_EMPTY'; end if;
    -- Leave space before room expiry for settlement even for the last possible round.
    v_cutoff:=least(v_room.expires_at-v_transport_window-interval '1 second',
      v_now+make_interval(secs=>v_room.round_seconds));
    if v_cutoff<=v_now then raise exception 'LIVE_ROUND_CHANGED'; end if;
    update private.live_rooms set phase='question',position=position+1,
      deadline=v_cutoff,round_closed_at=null,revision=revision+1 where id=p_room_id;
  elsif (p_action='close' and v_room.phase='question') or (p_action='finish' and v_room.phase<>'finished') then
    if v_room.phase='question' then
      v_cutoff:=least(v_now,v_room.deadline);
      if v_cutoff+v_transport_window>v_now and exists (
        select 1 from private.live_members m
        join public.profiles p on p.id=m.user_id and p.status='active'
        where m.room_id=p_room_id and private.is_live_member(p_room_id,m.user_id)
          and not exists(select 1 from private.live_answers a
            where a.room_id=m.room_id and a.user_id=m.user_id and a.position=v_room.position)
      ) then
        v_ready_at:=v_cutoff+v_transport_window;
      end if;
    end if;
    update private.live_rooms set
      phase=case when p_action='finish' or position=v_count then 'finished' else 'between' end,
      deadline=null,round_closed_at=v_cutoff,ranking_ready_at=v_ready_at,revision=revision+1
    where id=p_room_id;
  else
    raise exception 'LIVE_ROUND_CHANGED';
  end if;
  update public.live_room_signals set revision=p_revision+1 where room_id=p_room_id;
end;
$$;

create or replace function private.submit_live_answer(p_room_id uuid,p_position integer,p_response jsonb,p_received_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_room private.live_rooms:=private.lock_live_room(p_room_id,v_actor,false,true);
  v_item private.quiz_version_items;
  v_key jsonb;
  v_existing jsonb;
  v_cutoff timestamptz;
  v_points integer;
begin
  if not private.is_live_member(p_room_id,v_actor)
  then raise exception 'FORBIDDEN'; end if;
  select response into v_existing from private.live_answers where room_id=p_room_id and user_id=v_actor and position=p_position;
  if found then
    if v_existing=p_response then return jsonb_build_object('position',p_position,'accepted',true); end if;
    raise exception 'LIVE_ANSWER_LOCKED';
  end if;
  v_cutoff:=case when v_room.phase='question' then v_room.deadline
    when v_room.ranking_ready_at is not null then v_room.round_closed_at end;
  if p_position is distinct from v_room.position or v_cutoff is null
    or p_received_at<v_room.round_opened_at or p_received_at>=v_cutoff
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

create function private.broadcast_live_ranking(p_room private.live_rooms)
returns jsonb language plpgsql set search_path='' as $$
declare
  v_rows jsonb;
  v_users uuid[];
  v_snapshot jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('name',r.name,'score',r.score)
      order by r.score desc,r.joined_at,r.user_id),'[]'::jsonb),
    array_agg(r.user_id order by r.score desc,r.joined_at,r.user_id)
  into v_rows,v_users from private.live_ranked_members(p_room.id) r;
  v_snapshot:=jsonb_build_object('revision',p_room.revision,'phase',p_room.phase,
    'position',p_room.position,'server_now',clock_timestamp(),'ranking',v_rows);
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    perform realtime.send(jsonb_build_object('revision',p_room.revision,'ranking',true),
      'room_changed','live-room:v2:'||p_room.id::text,true);
    perform realtime.send(v_snapshot||jsonb_build_object('you_index',player.position-1),
      'round_ranking','live-opening:'||p_room.id::text||':'||player.user_id,true)
    from unnest(v_users) with ordinality as player(user_id,position);
  end if;
  return v_snapshot||jsonb_build_object('you_index',null);
end;
$$;
revoke all on function private.broadcast_live_ranking(private.live_rooms) from public,anon,authenticated;

create or replace function public.get_live_room(p_room_id uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_room private.live_rooms;
  v_version public.quiz_versions;
  v_item jsonb;
  v_ranking jsonb;
begin
  select * into v_room from private.live_rooms where id=p_room_id;
  if not found or not public.can_read_live_signal(p_room_id) then raise exception 'NOT_FOUND'; end if;
  if v_room.ranking_ready_at<=clock_timestamp() then
    -- Serialize settlement with in-flight answer writes and other readers trying to settle.
    v_room:=private.lock_live_room(p_room_id,v_actor);
    if v_room.ranking_ready_at<=clock_timestamp() then
      perform set_config('quizhub.live_ranking','on',true);
      update private.live_rooms set ranking_ready_at=null,revision=revision+1
        where id=p_room_id returning * into v_room;
      update public.live_room_signals set revision=v_room.revision where room_id=p_room_id;
      perform set_config('quizhub.live_ranking','off',true);
      perform private.broadcast_live_ranking(v_room);
    end if;
  end if;
  select * into v_version from public.quiz_versions where id=v_room.version_id;
  if v_room.phase='question' then
    select jsonb_build_object('id',i.id,'type',i.type,'content',i.content_snapshot,'options',i.options_snapshot,
      'passage',g.passage_snapshot,'group_title',g.title,'response',a.response) into v_item
    from private.quiz_version_items i
    left join private.quiz_version_groups g on g.id=i.group_version_id
    left join private.live_answers a on a.room_id=p_room_id and a.user_id=v_actor and a.position=i.position
    where i.version_id=v_room.version_id and i.position=v_room.position;
  elsif v_room.phase in ('between','finished') and v_room.ranking_ready_at is null then
    select coalesce(jsonb_agg(jsonb_build_object('name',r.name,'score',r.score,
      'you',r.user_id=v_actor) order by r.score desc,r.joined_at,r.user_id),'[]'::jsonb)
    into v_ranking from private.live_ranked_members(p_room_id) r;
  end if;
  return jsonb_build_object('id',v_room.id,
    'phase',case when v_room.ranking_ready_at is not null then 'settling' else v_room.phase end,
    'settles_at',v_room.ranking_ready_at,'position',v_room.position,'title',v_version.title,
    'revision',v_room.revision,'count',v_version.question_count,'deadline',v_room.deadline,
    'server_now',clock_timestamp(),'is_host',v_room.host_id=v_actor,
    'code',case when v_room.host_id=v_actor and v_room.phase='lobby' then v_room.code end,
    'member_count',(select count(*) from private.live_members where room_id=p_room_id),
    'item',v_item,'ranking',v_ranking);
end;
$$;

create or replace function public.publish_live_ranking(p_room_id uuid,p_revision integer,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_room private.live_rooms;
begin
  if p_action is null or p_action not in ('close','finish') then raise exception 'VALIDATION_ERROR'; end if;
  perform set_config('quizhub.live_ranking','on',true);
  perform public.change_live_round(p_room_id,p_revision,p_action);
  perform set_config('quizhub.live_ranking','off',true);
  select * into strict v_room from private.live_rooms where id=p_room_id;
  if v_room.ranking_ready_at is null then
    return private.broadcast_live_ranking(v_room);
  end if;
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    perform realtime.send(jsonb_build_object('revision',v_room.revision),
      'room_changed','live-room:v2:'||p_room_id::text,true);
  end if;
  return jsonb_build_object('phase','settling','revision',v_room.revision,
    'position',v_room.position,'server_now',clock_timestamp(),'settles_at',v_room.ranking_ready_at,
    'ranking',null,'you_index',null);
end;
$$;
