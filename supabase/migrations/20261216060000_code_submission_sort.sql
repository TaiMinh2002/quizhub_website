-- Use one sort key for both list ordering and the workbook cursor.
create function private.code_submission_sort_key(p_sort text, p_score numeric, p_submitted_at timestamptz)
returns numeric[] language sql immutable set search_path='' as $$
  select array[
    case p_sort when 'score_asc' then coalesce(p_score, 11)
      when 'score_desc' then coalesce(-p_score, 11) else 0 end,
    extract(epoch from p_submitted_at) * case when p_sort = 'submitted_asc' then 1 else -1 end
  ];
$$;

create function private.sorted_code_submissions(
  p_quiz_id uuid, p_owner uuid, p_student_name text, p_from date, p_to date,
  p_min_score numeric, p_max_score numeric, p_sort text
)
returns table (
  attempt_id uuid, student_name text, submitted_at timestamptz,
  version_id uuid, version_no integer, score_10 numeric, sort_key numeric[]
)
language plpgsql stable set search_path='' as $$
begin
  if p_sort is null or p_sort not in ('submitted_desc', 'submitted_asc', 'score_desc', 'score_asc')
    or p_min_score not between 0 and 10 or p_max_score not between 0 and 10
    or p_min_score > p_max_score then raise exception 'VALIDATION_ERROR'; end if;

  return query
    select a.*, private.code_submission_sort_key(p_sort, a.score_10, a.submitted_at)
    from private.filtered_code_submissions(p_quiz_id, p_owner, p_student_name, p_from, p_to) a
    where (p_min_score is null or a.score_10 >= p_min_score)
      and (p_max_score is null or a.score_10 <= p_max_score);
end;
$$;

revoke all on function private.code_submission_sort_key(text, numeric, timestamptz),
  private.sorted_code_submissions(uuid, uuid, text, date, date, numeric, numeric, text)
  from public, anon, authenticated;

create function public.list_code_submissions(
  p_quiz_id uuid, p_offset integer, p_limit integer,
  p_student_name text, p_from date, p_to date,
  p_min_score numeric, p_max_score numeric, p_sort text
)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_owner uuid := private.require_code_submission_owner(p_quiz_id);
begin
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit not between 1 and 50 then
    raise exception 'VALIDATION_ERROR';
  end if;

  return (
    with entries as materialized (
      select attempt_id, student_name, submitted_at, version_no, score_10, sort_key
      from private.sorted_code_submissions(p_quiz_id, v_owner, p_student_name, p_from, p_to, p_min_score, p_max_score, p_sort)
    )
    select jsonb_build_object('total', (select count(*) from entries), 'items', coalesce((
      select jsonb_agg(to_jsonb(a) - 'sort_key' order by a.sort_key, a.attempt_id desc)
      from (select * from entries order by sort_key, attempt_id desc limit p_limit offset p_offset) a
    ), '[]'::jsonb))
  );
end;
$$;

create function public.export_code_submissions(
  p_quiz_id uuid,
  p_before_submitted_at timestamptz,
  p_before_attempt_id uuid,
  p_student_name text,
  p_from date,
  p_to date,
  p_min_score numeric,
  p_max_score numeric,
  p_sort text,
  p_before_score_10 numeric
)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_owner uuid := private.require_code_submission_owner(p_quiz_id);
  v_cursor_key numeric[];
begin
  if (p_before_submitted_at is null) <> (p_before_attempt_id is null)
    or (p_before_submitted_at is not null and not isfinite(p_before_submitted_at))
    or p_before_score_10 not between 0 and 10
    or (p_before_submitted_at is null and p_before_score_10 is not null)
  then raise exception 'VALIDATION_ERROR'; end if;
  v_cursor_key := private.code_submission_sort_key(p_sort, p_before_score_10, p_before_submitted_at);

  return (
    with page as materialized (
      select * from private.sorted_code_submissions(p_quiz_id, v_owner, p_student_name, p_from, p_to, p_min_score, p_max_score, p_sort) a
      where p_before_submitted_at is null
        or a.sort_key > v_cursor_key
        or (a.sort_key = v_cursor_key and a.attempt_id < p_before_attempt_id)
      order by a.sort_key, a.attempt_id desc
      limit 100
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'attempt_id', a.attempt_id,
      'student_name', a.student_name,
      'submitted_at', a.submitted_at,
      'version_no', a.version_no,
      'score_10', a.score_10,
      'question_scores', (
        select jsonb_agg(answer.earned_points order by item.position)
        from private.quiz_version_items item
        left join private.attempt_items ai
          on ai.version_item_id = item.id and ai.attempt_id = a.attempt_id
        left join private.attempt_answers answer
          on answer.attempt_id = a.attempt_id and answer.attempt_item_id = ai.id
        where item.version_id = a.version_id
      )
    ) order by a.sort_key, a.attempt_id desc), '[]'::jsonb)
    from page a
  );
end;
$$;

revoke all on function public.list_code_submissions(uuid, integer, integer, text, date, date, numeric, numeric, text),
  public.export_code_submissions(uuid, timestamptz, uuid, text, date, date, numeric, numeric, text, numeric) from public, anon, authenticated;
grant execute on function public.list_code_submissions(uuid, integer, integer, text, date, date, numeric, numeric, text),
  public.export_code_submissions(uuid, timestamptz, uuid, text, date, date, numeric, numeric, text, numeric) to authenticated;

-- Keep earlier clients on the same queries with the original default order.
create or replace function public.list_code_submissions(
  p_quiz_id uuid, p_offset integer, p_limit integer,
  p_student_name text, p_from date, p_to date
)
returns jsonb language sql set search_path='' as $$
  select public.list_code_submissions(
    p_quiz_id, p_offset, p_limit, p_student_name, p_from, p_to, null, null, 'submitted_desc'
  );
$$;

create or replace function public.export_code_submissions(
  p_quiz_id uuid, p_before_submitted_at timestamptz, p_before_attempt_id uuid,
  p_student_name text, p_from date, p_to date
)
returns jsonb language sql set search_path='' as $$
  select public.export_code_submissions(
    p_quiz_id, p_before_submitted_at, p_before_attempt_id, p_student_name, p_from, p_to,
    null, null, 'submitted_desc', null
  );
$$;
