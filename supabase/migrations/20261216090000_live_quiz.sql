create table private.live_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id),
  quiz_id uuid not null references public.quizzes(id),
  version_id uuid not null references public.quiz_versions(id),
  request_id uuid not null,
  code text not null unique default upper(left(replace(gen_random_uuid()::text,'-',''),12)),
  phase text not null default 'lobby' check (phase in ('lobby','question','between','finished')),
  position integer not null default 0,
  revision integer not null default 1,
  round_seconds integer not null check (round_seconds between 10 and 120),
  deadline timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default clock_timestamp()+interval '2 hours',
  unique(host_id,request_id)
);
create index live_rooms_host_idx on private.live_rooms(host_id,created_at desc);
create table private.live_members (
  room_id uuid not null references private.live_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  joined_at timestamptz not null default clock_timestamp(),
  primary key(room_id,user_id)
);
create index live_members_user_idx on private.live_members(user_id,room_id);
create table private.live_answers (
  room_id uuid not null,
  user_id uuid not null,
  position integer not null,
  response jsonb not null,
  points integer not null,
  foreign key(room_id,user_id) references private.live_members(room_id,user_id) on delete cascade,
  primary key(room_id,user_id,position)
);
create table private.live_join_limits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  window_start timestamptz not null,
  tries integer not null
);
alter table private.live_rooms enable row level security;
alter table private.live_members enable row level security;
alter table private.live_answers enable row level security;
alter table private.live_join_limits enable row level security;
revoke all on private.live_rooms,private.live_members,private.live_answers,private.live_join_limits from public,anon,authenticated;

-- Only an opaque revision is sent over Realtime. The viewer fetches its own RPC view.
create table public.live_room_signals (
  room_id uuid primary key references private.live_rooms(id) on delete cascade,
  revision integer not null
);
alter table public.live_room_signals enable row level security;
revoke all on public.live_room_signals from public,anon,authenticated;
grant select on public.live_room_signals to authenticated;

create function private.live_room_available(p_room private.live_rooms)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.quizzes q
    join public.profiles owner on owner.id=q.owner_id and owner.status='active'
    join public.quiz_versions v on v.id=p_room.version_id
    join public.subjects s on s.id=v.subject_id and s.is_active
    join public.categories c on c.id=s.category_id and c.is_active
    where q.id=p_room.quiz_id and q.lifecycle='published' and q.moderation_status='visible'
      and not exists(select 1 from private.quiz_restrictions x
        where x.quiz_id=q.id and x.revoked_at>=p_room.created_at)
      and not exists(select 1 from private.actor_revocations x
        where x.user_id=p_room.host_id and x.event_type='account' and x.revoked_at>=p_room.created_at)
  );
$$;
create function private.is_live_member(p_room_id uuid,p_actor uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.live_members m
    where m.room_id=p_room_id and m.user_id=p_actor
      and not exists(select 1 from private.actor_revocations x
        where x.user_id=p_actor and x.event_type='account' and x.revoked_at>=m.joined_at));
$$;
create function public.can_read_live_signal(p_room_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from private.live_rooms r
    join public.profiles p on p.id=auth.uid() and p.status='active'
    where r.id=p_room_id and r.expires_at>statement_timestamp()
      and (r.host_id=p.id or private.is_live_member(r.id,p.id))
      and private.live_room_available(r)
  );
$$;
create policy live_signal_members on public.live_room_signals for select to authenticated
  using (public.can_read_live_signal(room_id));

do $$ begin
  if exists(select 1 from pg_catalog.pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.live_room_signals;
  end if;
end $$;

create function public.create_live_room(p_quiz_id uuid,p_round_seconds integer,p_request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_version uuid;
  v_room uuid;
begin
  if p_quiz_id is null or p_request_id is null or p_round_seconds is null or p_round_seconds not between 10 and 120
  then raise exception 'VALIDATION_ERROR'; end if;
  perform private.lock_attempt_access(p_quiz_id,v_actor,null);
  perform private.require_active();
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('live-room-quota',0));
  select id into v_room from private.live_rooms
    where host_id=v_actor and request_id=p_request_id and quiz_id=p_quiz_id and round_seconds=p_round_seconds;
  if found then return v_room; end if;
  if exists(select 1 from private.live_rooms where host_id=v_actor and request_id=p_request_id)
  then raise exception 'REQUEST_ID_REUSED'; end if;
  select v.id into v_version from public.quizzes q
    join public.quiz_versions v on v.id=q.current_version_id
    join public.subjects s on s.id=v.subject_id and s.is_active
    join public.categories c on c.id=s.category_id and c.is_active
    where q.id=p_quiz_id and q.owner_id=v_actor and q.lifecycle='published' and q.moderation_status='visible'
      and v.mode in ('practice','exam')
      and not exists(select 1 from private.quiz_version_items i where i.version_id=v.id and i.type not in ('single_choice','multiple_choice','true_false','fill_blank'))
      and (v.opens_at is null or v.opens_at<=clock_timestamp())
      and (v.closes_at is null or v.closes_at>clock_timestamp());
  if not found then raise exception 'LIVE_QUIZ_UNAVAILABLE'; end if;
  -- Free-tier starting limit. Bound retained rows as well as active rooms.
  if (select count(*) from private.live_rooms r where phase<>'finished' and expires_at>clock_timestamp() and private.live_room_available(r))>=4
    or exists(select 1 from private.live_rooms r where host_id=v_actor and phase<>'finished' and expires_at>clock_timestamp() and private.live_room_available(r))
    or (select count(*) from private.live_rooms where host_id=v_actor and created_at>clock_timestamp()-interval '1 day')>=10
  then raise exception 'LIVE_ROOM_LIMIT'; end if;
  delete from private.live_rooms where host_id=v_actor and expires_at<clock_timestamp()-interval '7 days';
  insert into private.live_rooms(host_id,quiz_id,version_id,request_id,round_seconds)
    values(v_actor,p_quiz_id,v_version,p_request_id,p_round_seconds) returning id into v_room;
  insert into public.live_room_signals values(v_room,1);
  return v_room;
end;
$$;

-- Every mutation locks before rechecking status and the round. The room lock
-- serializes joins, deadline changes and final submissions.
create function private.lock_live_room(p_room_id uuid,p_actor uuid,p_join boolean default false)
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
  select * into v_room from private.live_rooms where id=p_room_id for update;
  if not found or v_room.expires_at<=clock_timestamp() or not private.live_room_available(v_room)
  then raise exception 'NOT_FOUND'; end if;
  return v_room;
end;
$$;

create function public.join_live_room(p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_id uuid; v_room private.live_rooms; v_tries integer;
begin
  if p_code is null or char_length(p_code)>32 then raise exception 'VALIDATION_ERROR'; end if;
  insert into private.live_join_limits values(v_actor,clock_timestamp(),1)
    on conflict(user_id) do update set
      tries=case when live_join_limits.window_start<clock_timestamp()-interval '1 hour' then 1 else least(31,live_join_limits.tries+1) end,
      window_start=case when live_join_limits.window_start<clock_timestamp()-interval '1 hour' then clock_timestamp() else live_join_limits.window_start end
    returning tries into v_tries;
  if v_tries>30 then return jsonb_build_object('error','RATE_LIMITED'); end if;
  select r.id into v_id from private.live_rooms r
    where r.code=upper(btrim(p_code)) and r.expires_at>clock_timestamp() and private.live_room_available(r);
  if not found then return jsonb_build_object('error','INVALID_OR_EXPIRED_CODE'); end if;
  v_room:=private.lock_live_room(v_id,v_actor,true);
  if v_room.host_id=v_actor or private.is_live_member(v_id,v_actor)
  then return jsonb_build_object('room_id',v_id); end if;
  if exists(select 1 from private.live_members where room_id=v_id and user_id=v_actor)
  then return jsonb_build_object('error','FORBIDDEN'); end if;
  if v_room.phase<>'lobby' then return jsonb_build_object('error','LIVE_ROOM_STARTED'); end if;
  if (select count(*) from private.live_members where room_id=v_id)>=30
  then return jsonb_build_object('error','LIVE_ROOM_FULL'); end if;
  insert into private.live_members(room_id,user_id) values(v_id,v_actor);
  update private.live_rooms set revision=revision+1 where id=v_id returning revision into v_tries;
  update public.live_room_signals set revision=v_tries where room_id=v_id;
  return jsonb_build_object('room_id',v_id);
end;
$$;

create function public.change_live_round(p_room_id uuid,p_revision integer,p_action text)
returns void language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_room private.live_rooms:=private.lock_live_room(p_room_id,v_actor);
  v_count integer;
  v_now timestamptz:=clock_timestamp();
begin
  if v_room.host_id<>v_actor then raise exception 'FORBIDDEN'; end if;
  if p_revision is distinct from v_room.revision then raise exception 'REVISION_CONFLICT'; end if;
  select question_count into v_count from public.quiz_versions where id=v_room.version_id;
  if p_action='next' and v_room.phase in ('lobby','between') and v_room.position<v_count then
    if not exists(select 1 from private.live_members where room_id=p_room_id)
    then raise exception 'LIVE_ROOM_EMPTY'; end if;
    update private.live_rooms set phase='question',position=position+1,
      deadline=least(expires_at,v_now+make_interval(secs=>round_seconds)),revision=revision+1 where id=p_room_id;
  elsif p_action='close' and v_room.phase='question' then
    update private.live_rooms set phase=case when position=v_count then 'finished' else 'between' end,
      deadline=null,revision=revision+1 where id=p_room_id;
  elsif p_action='finish' and v_room.phase<>'finished' then
    update private.live_rooms set phase='finished',deadline=null,revision=revision+1 where id=p_room_id;
  else
    raise exception 'LIVE_ROUND_CHANGED';
  end if;
  update public.live_room_signals set revision=p_revision+1 where room_id=p_room_id;
end;
$$;

create function private.score_live_response(p_type text,p_options jsonb,p_key jsonb,p_response jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare v_options text[]; v_correct text[];
begin
  if p_response is null or jsonb_typeof(p_response)<>'object' or octet_length(p_response::text)>2048
  then raise exception 'VALIDATION_ERROR'; end if;
  if p_type in ('single_choice','multiple_choice') then
    if (p_response-'option_ids')<>'{}'::jsonb or jsonb_typeof(p_response->'option_ids') is distinct from 'array'
    then raise exception 'VALIDATION_ERROR'; end if;
    select array_agg(value order by value) into v_options from jsonb_array_elements_text(p_response->'option_ids');
    if coalesce(cardinality(v_options),0) not between 1 and 8 or (p_type='single_choice' and cardinality(v_options)<>1)
      or exists(select 1 from unnest(v_options) o(id) where not exists(select 1 from jsonb_array_elements(p_options) p where p->>'id'=o.id))
      or cardinality(v_options)<>(select count(distinct id) from unnest(v_options) o(id))
    then raise exception 'VALIDATION_ERROR'; end if;
    select array_agg(value order by value) into v_correct from jsonb_array_elements_text(p_key->'option_ids');
    return v_options=v_correct;
  elsif p_type='true_false' then
    if (p_response-'value')<>'{}'::jsonb or jsonb_typeof(p_response->'value') is distinct from 'boolean'
    then raise exception 'VALIDATION_ERROR'; end if;
    return p_response->'value'=p_key->'value';
  elsif p_type='fill_blank' then
    if (p_response-'text')<>'{}'::jsonb or jsonb_typeof(p_response->'text') is distinct from 'string'
      or char_length(p_response->>'text')>200 or private.normalize_answer(p_response->>'text')=''
    then raise exception 'VALIDATION_ERROR'; end if;
    return exists(select 1 from jsonb_array_elements_text(p_key->'accepted') a(value)
      where private.normalize_answer(a.value,(p_key->>'case_sensitive')::boolean)=
        private.normalize_answer(p_response->>'text',(p_key->>'case_sensitive')::boolean));
  end if;
  raise exception 'VALIDATION_ERROR';
end;
$$;

create function public.answer_live_question(p_room_id uuid,p_position integer,p_response jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=private.require_active();
  v_room private.live_rooms:=private.lock_live_room(p_room_id,v_actor);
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
  if p_position is distinct from v_room.position or v_room.phase<>'question' or v_room.deadline<=clock_timestamp()
  then raise exception 'LIVE_ROUND_CLOSED'; end if;
  select * into strict v_item from private.quiz_version_items where version_id=v_room.version_id and position=p_position;
  select key_snapshot into strict v_key from private.quiz_version_keys where version_item_id=v_item.id;
  v_points:=case when private.score_live_response(v_item.type,v_item.options_snapshot,v_key,p_response) then v_item.points else 0 end;
  insert into private.live_answers values(p_room_id,v_actor,p_position,p_response,v_points);
  return jsonb_build_object('position',p_position,'accepted',true);
end;
$$;

create function public.get_live_room(p_room_id uuid)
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
    select coalesce(jsonb_agg(jsonb_build_object('name',ranked.name,'score',ranked.score,
      'you',ranked.user_id=v_actor) order by ranked.score desc,ranked.joined_at,ranked.user_id),'[]'::jsonb) into v_ranking
    from (select m.user_id,m.joined_at,p.display_name as name,coalesce(sum(a.points),0) as score
      from private.live_members m join public.profiles p on p.id=m.user_id and p.status='active'
      left join private.live_answers a on a.room_id=m.room_id and a.user_id=m.user_id
      where m.room_id=p_room_id and private.is_live_member(p_room_id,m.user_id) group by m.user_id,m.joined_at,p.display_name) ranked;
  end if;
  return jsonb_build_object('id',v_room.id,'phase',v_room.phase,'position',v_room.position,'title',v_version.title,
    'revision',v_room.revision,'count',v_version.question_count,'deadline',v_room.deadline,
    'server_now',clock_timestamp(),'is_host',v_room.host_id=v_actor,
    'code',case when v_room.host_id=v_actor and v_room.phase='lobby' then v_room.code end,
    'member_count',(select count(*) from private.live_members where room_id=p_room_id),
    'item',v_item,'ranking',v_ranking);
end;
$$;

create function public.list_my_live_rooms()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (
    select r.id,r.phase,r.created_at,v.title,r.host_id=v_actor as is_host
    from private.live_rooms r join public.quiz_versions v on v.id=r.version_id
    where r.expires_at>statement_timestamp() and private.live_room_available(r)
      and (r.host_id=v_actor or private.is_live_member(r.id,v_actor))
    order by r.created_at desc,r.id limit 24
  ) r),'[]'::jsonb);
end;
$$;
revoke all on function private.live_room_available(private.live_rooms),private.lock_live_room(uuid,uuid,boolean),private.is_live_member(uuid,uuid),
  private.score_live_response(text,jsonb,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.can_read_live_signal(uuid),public.create_live_room(uuid,integer,uuid),
  public.join_live_room(text),public.change_live_round(uuid,integer,text),public.answer_live_question(uuid,integer,jsonb),
  public.get_live_room(uuid),public.list_my_live_rooms() from public,anon,authenticated;
grant execute on function public.can_read_live_signal(uuid),public.create_live_room(uuid,integer,uuid),
  public.join_live_room(text),public.change_live_round(uuid,integer,text),public.answer_live_question(uuid,integer,jsonb),
  public.get_live_room(uuid),public.list_my_live_rooms() to authenticated;

create function public.list_live_source_quizzes()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'title',v.title) order by v.title,q.id)
    from public.quizzes q
    join public.quiz_versions v on v.id=q.current_version_id
    join public.subjects s on s.id=v.subject_id and s.is_active
    join public.categories c on c.id=s.category_id and c.is_active
    where q.owner_id=v_actor and q.lifecycle='published' and q.moderation_status='visible'
      and v.mode in ('practice','exam')
      and not exists(select 1 from private.quiz_version_items i where i.version_id=v.id and i.type not in ('single_choice','multiple_choice','true_false','fill_blank'))
      and (v.opens_at is null or v.opens_at<=statement_timestamp())
      and (v.closes_at is null or v.closes_at>statement_timestamp())
  ),'[]'::jsonb);
end;
$$;
revoke all on function public.list_live_source_quizzes() from public,anon,authenticated;
grant execute on function public.list_live_source_quizzes() to authenticated;
