-- Reference data only. A subject topic can belong to several study paths.
create table private.study_paths (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  track text not null check (char_length(track) between 1 and 80),
  name text not null check (char_length(name) between 1 and 100),
  description text not null default '',
  practice_forms text[] not null default '{}',
  sort_order integer not null,
  is_active boolean not null default true,
  unique (subject_id, slug)
);
create table private.study_path_topics (
  path_id uuid not null references private.study_paths(id),
  topic_id uuid not null references public.topics(id),
  section text not null check (char_length(section) between 1 and 100),
  sort_order integer not null,
  primary key (path_id, topic_id)
);
create index study_path_topics_topic_idx on private.study_path_topics(topic_id);
alter table private.study_paths enable row level security;
alter table private.study_path_topics enable row level security;
revoke all on private.study_paths, private.study_path_topics from public, anon, authenticated;

-- Recheck both subjects on read, including after an admin moves or hides a topic.
create function public.get_study_paths(p_subject_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'slug', p.slug, 'track', p.track, 'name', p.name,
    'description', p.description, 'practice_forms', p.practice_forms, 'topics', items.topics
  ) order by p.sort_order, p.slug), '[]'::jsonb)
  from private.study_paths p
  join public.subjects s on s.id=p.subject_id and s.is_active
  join public.categories c on c.id=s.category_id and c.is_active
  cross join lateral (
    select jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name, 'slug', t.slug, 'section', m.section
    ) order by m.sort_order, t.slug) as topics
    from private.study_path_topics m
    join public.topics t on t.id=m.topic_id and t.subject_id=p.subject_id
    where m.path_id=p.id and public.is_topic_visible(t.id)
  ) items
  where p.subject_id=p_subject_id and p.is_active and items.topics is not null;
$$;
revoke all on function public.get_study_paths(uuid) from public, anon, authenticated;
grant execute on function public.get_study_paths(uuid) to anon, authenticated;

-- Related public quizzes only. Match before pagination, never return items or keys.
create function public.list_study_quizzes(
  p_path_id uuid, p_subject_id uuid, p_section text default null,
  p_topic_id uuid default null, p_category_id uuid default null,
  p_search text default '', p_difficulty text default null,
  p_sort text default 'newest', p_offset integer default 0, p_limit integer default 24
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_path_id is null or p_subject_id is null or char_length(p_section)>100
     or p_search is null or char_length(p_search)>100
     or p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50
     or p_sort is null or p_sort not in ('newest','oldest','title')
     or p_difficulty is not null and p_difficulty not in ('easy','medium','hard')
  then raise exception 'VALIDATION_ERROR'; end if;
  return coalesce((select jsonb_agg(private.quiz_metadata(hit.id) order by hit.pos) from (
    select v.id, row_number() over (order by
      case when p_sort='title' then v.title end,
      case when p_sort='oldest' then v.published_at end,
      case when p_sort='newest' then v.published_at end desc, v.id
    ) as pos
    from public.quizzes q
    join public.quiz_versions v on v.id=q.current_version_id
    join public.profiles a on a.id=q.owner_id and a.status='active'
    join public.subjects s on s.id=v.subject_id and s.is_active
    join public.categories c on c.id=s.category_id and c.is_active
    join private.study_paths p on p.id=p_path_id and p.subject_id=s.id and p.is_active
    where q.lifecycle='published' and q.moderation_status='visible' and v.visibility='public'
      and s.id=p_subject_id and (p_category_id is null or c.id=p_category_id)
      and (p_difficulty is null or v.difficulty=p_difficulty)
      and strpos(lower(v.title||' '||v.description), lower(p_search))>0
      and exists (
        select 1 from private.quiz_version_items i
        join private.study_path_topics m on m.topic_id=i.topic_id and m.path_id=p.id
        join public.topics t on t.id=m.topic_id and t.subject_id=s.id
        where i.version_id=v.id and public.is_topic_visible(t.id)
          and (p_section is null or m.section=p_section)
          and (p_topic_id is null or t.id=p_topic_id)
      )
    order by pos limit p_limit offset p_offset
  ) hit), '[]'::jsonb);
end; $$;
revoke all on function public.list_study_quizzes(uuid,uuid,text,uuid,uuid,text,text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.list_study_quizzes(uuid,uuid,text,uuid,uuid,text,text,text,integer,integer) to anon, authenticated;
