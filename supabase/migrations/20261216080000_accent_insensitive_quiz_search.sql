-- Keep Vietnamese search keys private and use the same normalization for both catalogs.
create function private.search_text_key(p_text text)
returns text language sql immutable strict set search_path='' as $$
  select translate(regexp_replace(normalize(private.normalize_answer(p_text), NFD),
    U&'[\0300-\036f]', '', 'g'), 'đ', 'd');
$$;
revoke all on function private.search_text_key(text) from public, anon, authenticated;

create or replace function private.code_submission_name_key(p_name text)
returns text language sql immutable set search_path='' as $$
  select private.search_text_key(p_name);
$$;

create or replace function public.list_public_quizzes(
  p_search text default '', p_category_id uuid default null,
  p_subject_id uuid default null, p_topic_id uuid default null,
  p_difficulty text default null, p_sort text default 'newest',
  p_offset integer default 0, p_limit integer default 24
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_search text;
begin
  if p_search is null or char_length(p_search)>100
     or p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50
     or p_sort is null or p_sort not in ('newest','oldest','title')
     or p_difficulty is not null and p_difficulty not in ('easy','medium','hard')
  then raise exception 'VALIDATION_ERROR'; end if;
  v_search := private.search_text_key(p_search);
  return coalesce((select jsonb_agg(private.quiz_metadata(hit.id) order by hit.pos) from (
    select v.id, row_number() over (order by
      case when p_sort='title' then v.title end,
      case when p_sort='oldest' then v.published_at end,
      case when p_sort='newest' then v.published_at end desc, v.id
    ) as pos
    from public.quizzes q
    join public.quiz_versions v on v.id=q.current_version_id
    join public.profiles p on p.id=q.owner_id and p.status='active'
    join public.subjects s on s.id=v.subject_id and s.is_active
    join public.categories c on c.id=s.category_id and c.is_active
    where q.lifecycle='published' and q.moderation_status='visible' and v.visibility='public'
      and (v_search='' or strpos(private.search_text_key(v.title||' '||v.description), v_search)>0)
      and (p_category_id is null or s.category_id=p_category_id)
      and (p_subject_id is null or s.id=p_subject_id)
      and (p_difficulty is null or v.difficulty=p_difficulty)
      and (p_topic_id is null or exists (
        select 1 from private.quiz_version_items i
        where i.version_id=v.id and i.topic_id=p_topic_id and public.is_topic_visible(i.topic_id)
      ))
    order by pos limit p_limit offset p_offset
  ) hit), '[]'::jsonb);
end; $$;

create or replace function public.list_study_quizzes(
  p_path_id uuid, p_subject_id uuid, p_section text default null,
  p_topic_id uuid default null, p_category_id uuid default null,
  p_search text default '', p_difficulty text default null,
  p_sort text default 'newest', p_offset integer default 0, p_limit integer default 24
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_search text;
begin
  if p_path_id is null or p_subject_id is null or char_length(p_section)>100
     or p_search is null or char_length(p_search)>100
     or p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50
     or p_sort is null or p_sort not in ('newest','oldest','title')
     or p_difficulty is not null and p_difficulty not in ('easy','medium','hard')
  then raise exception 'VALIDATION_ERROR'; end if;
  v_search := private.search_text_key(p_search);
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
    left join private.sample_quizzes library on library.quiz_id=q.id
    where (library.quiz_id is null or
      (library.path_id=p.id and (p_section is null or library.section=p_section)))
      and q.lifecycle='published' and q.moderation_status='visible' and v.visibility='public'
      and s.id=p_subject_id and (p_category_id is null or c.id=p_category_id)
      and (p_difficulty is null or v.difficulty=p_difficulty)
      and (v_search='' or strpos(private.search_text_key(v.title||' '||v.description), v_search)>0)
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
