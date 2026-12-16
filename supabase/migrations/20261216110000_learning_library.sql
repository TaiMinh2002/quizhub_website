create table private.quiz_collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check(char_length(name) between 1 and 80),
  unique(owner_id,name)
);
create table private.quiz_collection_items (
  collection_id uuid not null references private.quiz_collections(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  added_at timestamptz not null default clock_timestamp(),
  primary key(collection_id,quiz_id)
);
create table private.creator_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  followed_at timestamptz not null default clock_timestamp(),
  primary key(follower_id,creator_id),
  check(follower_id<>creator_id)
);
alter table private.quiz_collections enable row level security;
alter table private.quiz_collection_items enable row level security;
alter table private.creator_follows enable row level security;
revoke all on private.quiz_collections,private.quiz_collection_items,private.creator_follows from public,anon,authenticated;

create view private.library_public_quizzes as
  select q.id,q.owner_id,v.id as version_id,v.published_at
  from public.quizzes q
  join public.quiz_versions v on v.id=q.current_version_id and v.visibility='public'
  join public.profiles p on p.id=q.owner_id and p.status='active'
  join public.subjects s on s.id=v.subject_id and s.is_active
  join public.categories c on c.id=s.category_id and c.is_active
  where q.lifecycle='published' and q.moderation_status='visible';
revoke all on private.library_public_quizzes from public,anon,authenticated;

create function public.list_quiz_collections(p_quiz_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'contains',
    p_quiz_id is not null and exists(select 1 from private.quiz_collection_items i where i.collection_id=c.id and i.quiz_id=p_quiz_id))
    order by c.name,c.id) from private.quiz_collections c where c.owner_id=v_actor),'[]'::jsonb);
end;
$$;
create function public.save_quiz_collection(p_id uuid,p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_id uuid;
begin
  p_name:=btrim(p_name);
  if nullif(p_name,'') is null or char_length(p_name)>80 then raise exception 'VALIDATION_ERROR'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('quiz-collection:'||v_actor::text,0));
  if p_id is null then
    select id into v_id from private.quiz_collections where owner_id=v_actor and name=p_name;
    if found then return v_id; end if;
    if (select count(*) from private.quiz_collections where owner_id=v_actor)>=20 then raise exception 'QUOTA_EXCEEDED'; end if;
    insert into private.quiz_collections(owner_id,name) values(v_actor,p_name) returning id into v_id;
    return v_id;
  end if;
  update private.quiz_collections set name=p_name where owner_id=v_actor and id=p_id returning id into v_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  return v_id;
exception when unique_violation then raise exception 'COLLECTION_NAME_EXISTS';
end;
$$;
create function public.delete_quiz_collection(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  delete from private.quiz_collections where owner_id=v_actor and id=p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;
create function public.set_collection_quiz(p_id uuid,p_quiz_id uuid,p_saved boolean)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  if p_quiz_id is null or p_saved is null then raise exception 'VALIDATION_ERROR'; end if;
  perform 1 from private.quiz_collections where owner_id=v_actor and id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not p_saved then
    delete from private.quiz_collection_items where collection_id=p_id and quiz_id=p_quiz_id;
    return;
  end if;
  if not exists(select 1 from private.library_public_quizzes where id=p_quiz_id) then raise exception 'NOT_FOUND'; end if;
  if exists(select 1 from private.quiz_collection_items where collection_id=p_id and quiz_id=p_quiz_id) then return; end if;
  if (select count(*) from private.quiz_collection_items where collection_id=p_id)>=50 then raise exception 'QUOTA_EXCEEDED'; end if;
  insert into private.quiz_collection_items(collection_id,quiz_id) values(p_id,p_quiz_id);
end;
$$;
create function public.list_collection_quizzes(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  if not exists(select 1 from private.quiz_collections where owner_id=v_actor and id=p_id) then raise exception 'NOT_FOUND'; end if;
  return coalesce((select jsonb_agg(private.quiz_metadata(q.version_id) order by i.added_at desc,q.id)
    from private.quiz_collection_items i join private.library_public_quizzes q on q.id=i.quiz_id
    where i.collection_id=p_id),'[]'::jsonb);
end;
$$;
create function public.get_quiz_creator_follow(p_quiz_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_owner uuid;
begin
  select owner_id into v_owner from private.library_public_quizzes where id=p_quiz_id;
  return jsonb_build_object('available',v_owner is not null and v_owner<>v_actor,'following',
    exists(select 1 from private.creator_follows where follower_id=v_actor and creator_id=v_owner));
end;
$$;
create function public.set_quiz_creator_follow(p_quiz_id uuid,p_following boolean)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_owner uuid;
begin
  select owner_id into v_owner from private.library_public_quizzes where id=p_quiz_id;
  if v_owner is null then raise exception 'NOT_FOUND'; end if;
  if v_owner=v_actor or p_following is null then raise exception 'VALIDATION_ERROR'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creator-follow:'||v_actor::text,0));
  if p_following then
    if exists(select 1 from private.creator_follows where follower_id=v_actor and creator_id=v_owner) then return; end if;
    if (select count(*) from private.creator_follows where follower_id=v_actor)>=100 then raise exception 'QUOTA_EXCEEDED'; end if;
    insert into private.creator_follows(follower_id,creator_id) values(v_actor,v_owner);
  else
    delete from private.creator_follows where follower_id=v_actor and creator_id=v_owner;
  end if;
end;
$$;
create function public.list_followed_quizzes(p_offset integer default 0,p_limit integer default 24)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
  return coalesce((select jsonb_agg(private.quiz_metadata(r.version_id) order by r.published_at desc,r.id)
    from (select q.id,q.version_id,q.published_at from private.library_public_quizzes q
      join private.creator_follows f on f.creator_id=q.owner_id
      where f.follower_id=v_actor order by q.published_at desc,q.id limit p_limit offset p_offset) r),'[]'::jsonb);
end;
$$;
create function public.get_my_learning_badges()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  return (with results as (
    select count(*) as submitted,count(*) filter(where score_10=10) as perfect
    from private.quiz_attempts where user_id=v_actor and status='submitted'
  )
  select jsonb_build_object('first_attempt',submitted>=1,'five_attempts',submitted>=5,'perfect_score',perfect>=1)
    from results);
end;
$$;
revoke all on function public.list_quiz_collections(uuid),public.save_quiz_collection(uuid,text),public.delete_quiz_collection(uuid),
  public.set_collection_quiz(uuid,uuid,boolean),public.list_collection_quizzes(uuid),public.get_quiz_creator_follow(uuid),
  public.set_quiz_creator_follow(uuid,boolean),public.list_followed_quizzes(integer,integer),public.get_my_learning_badges()
from public,anon,authenticated;
grant execute on function public.list_quiz_collections(uuid),public.save_quiz_collection(uuid,text),public.delete_quiz_collection(uuid),
  public.set_collection_quiz(uuid,uuid,boolean),public.list_collection_quizzes(uuid),public.get_quiz_creator_follow(uuid),
  public.set_quiz_creator_follow(uuid,boolean),public.list_followed_quizzes(integer,integer),public.get_my_learning_badges()
to authenticated;

create function public.list_followed_creators()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id',f.creator_id,'name',p.display_name)
    order by p.display_name,f.creator_id) from private.creator_follows f join public.profiles p on p.id=f.creator_id
    where f.follower_id=v_actor),'[]'::jsonb);
end;
$$;
create function public.unfollow_creator(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  delete from private.creator_follows where follower_id=v_actor and creator_id=p_id;
end;
$$;
revoke all on function public.list_followed_creators(),public.unfollow_creator(uuid) from public,anon,authenticated;
grant execute on function public.list_followed_creators(),public.unfollow_creator(uuid) to authenticated;
