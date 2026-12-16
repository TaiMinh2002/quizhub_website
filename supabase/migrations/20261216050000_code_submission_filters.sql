-- Keep the list and workbook scoped to the same eligible, filtered submissions.
create function private.code_submission_name_key(p_name text)
returns text language sql immutable set search_path='' as $$
  select translate(regexp_replace(normalize(private.normalize_answer(p_name), NFD),
    U&'[\0300-\036f]', '', 'g'), 'đ', 'd');
$$;

create function private.filtered_code_submissions(
  p_quiz_id uuid, p_owner uuid, p_student_name text, p_from date, p_to date
)
returns table (
  attempt_id uuid, student_name text, submitted_at timestamptz,
  version_id uuid, version_no integer, score_10 numeric
)
language plpgsql stable set search_path='' as $$
declare
  v_search text := nullif(private.code_submission_name_key(p_student_name), '');
begin
  if char_length(p_student_name) > 100
    or (p_from is not null and (not isfinite(p_from) or p_from < date '0001-01-01' or p_from > date '9999-12-31'))
    or (p_to is not null and (not isfinite(p_to) or p_to < date '0001-01-01' or p_to > date '9999-12-31'))
    or p_from > p_to then raise exception 'VALIDATION_ERROR'; end if;

  return query
    select a.id, p.display_name, a.submitted_at, a.version_id, v.version_no, a.score_10
    from private.code_submissions(p_quiz_id, p_owner) a
    join public.profiles p on p.id = a.user_id
    join public.quiz_versions v on v.id = a.version_id
    where (v_search is null or strpos(private.code_submission_name_key(p.display_name), v_search) > 0)
      and (p_from is null or a.submitted_at >= p_from::timestamp at time zone 'Asia/Ho_Chi_Minh')
      and (p_to is null or a.submitted_at < (p_to + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh');
end;
$$;

revoke all on function private.code_submission_name_key(text),
  private.filtered_code_submissions(uuid, uuid, text, date, date) from public, anon, authenticated;

create function public.list_code_submissions(
  p_quiz_id uuid, p_offset integer, p_limit integer,
  p_student_name text, p_from date, p_to date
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
      select attempt_id, student_name, submitted_at, version_no, score_10
      from private.filtered_code_submissions(p_quiz_id, v_owner, p_student_name, p_from, p_to)
    )
    select jsonb_build_object('total', (select count(*) from entries), 'items', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.submitted_at desc, a.attempt_id desc)
      from (select * from entries order by submitted_at desc, attempt_id desc limit p_limit offset p_offset) a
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
  p_to date
)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_owner uuid := private.require_code_submission_owner(p_quiz_id);
begin
  if (p_before_submitted_at is null) <> (p_before_attempt_id is null)
    or (p_before_submitted_at is not null and not isfinite(p_before_submitted_at))
  then raise exception 'VALIDATION_ERROR'; end if;

  return (
    with page as materialized (
      select * from private.filtered_code_submissions(p_quiz_id, v_owner, p_student_name, p_from, p_to) a
      where p_before_submitted_at is null or
        (a.submitted_at, a.attempt_id) < (p_before_submitted_at, p_before_attempt_id)
      order by a.submitted_at desc, a.attempt_id desc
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
    ) order by a.submitted_at desc, a.attempt_id desc), '[]'::jsonb)
    from page a
  );
end;
$$;

revoke all on function public.list_code_submissions(uuid, integer, integer, text, date, date),
  public.export_code_submissions(uuid, timestamptz, uuid, text, date, date) from public, anon, authenticated;
grant execute on function public.list_code_submissions(uuid, integer, integer, text, date, date),
  public.export_code_submissions(uuid, timestamptz, uuid, text, date, date) to authenticated;

-- Preserve the pre-filter RPC signatures during deployment and for older clients.
create or replace function public.list_code_submissions(
  p_quiz_id uuid, p_offset integer default 0, p_limit integer default 24
)
returns jsonb language sql set search_path='' as $$
  select public.list_code_submissions(p_quiz_id, p_offset, p_limit, null, null, null);
$$;

create or replace function public.export_code_submissions(
  p_quiz_id uuid,
  p_before_submitted_at timestamptz default null,
  p_before_attempt_id uuid default null
)
returns jsonb language sql set search_path='' as $$
  select public.export_code_submissions(p_quiz_id, p_before_submitted_at, p_before_attempt_id, null, null, null);
$$;
