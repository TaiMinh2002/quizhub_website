-- Share the eligibility, dates, names and score bounds with list and export.
create function private.scored_code_submissions(
  p_quiz_id uuid, p_owner uuid, p_student_name text, p_from date, p_to date,
  p_min_score numeric, p_max_score numeric
)
returns table (
  attempt_id uuid, student_name text, submitted_at timestamptz,
  version_id uuid, version_no integer, score_10 numeric
)
language plpgsql stable set search_path='' as $$
begin
  if p_min_score not between 0 and 10 or p_max_score not between 0 and 10
    or p_min_score > p_max_score then raise exception 'VALIDATION_ERROR'; end if;

  return query
    select a.*
    from private.filtered_code_submissions(p_quiz_id, p_owner, p_student_name, p_from, p_to) a
    where (p_min_score is null or a.score_10 >= p_min_score)
      and (p_max_score is null or a.score_10 <= p_max_score);
end;
$$;

revoke all on function private.scored_code_submissions(uuid, uuid, text, date, date, numeric, numeric)
  from public, anon, authenticated;

create or replace function private.sorted_code_submissions(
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
  then raise exception 'VALIDATION_ERROR'; end if;

  return query
    select a.*, private.code_submission_sort_key(p_sort, a.score_10, a.submitted_at)
    from private.scored_code_submissions(p_quiz_id, p_owner, p_student_name, p_from, p_to, p_min_score, p_max_score) a;
end;
$$;

create function public.get_code_submission_stats(
  p_quiz_id uuid, p_student_name text, p_from date, p_to date,
  p_min_score numeric, p_max_score numeric
)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_owner uuid := private.require_code_submission_owner(p_quiz_id);
begin
  return (
    with entries as materialized (
      select attempt_id, version_id, version_no, score_10
      from private.scored_code_submissions(p_quiz_id, v_owner, p_student_name, p_from, p_to, p_min_score, p_max_score)
    ), totals as (
      select count(*) as submission_count, round(avg(score_10), 2) as average_score,
        max(score_10) as max_score, min(score_10) as min_score
      from entries
    ), version_totals as (
      select version_id, version_no, count(*) as submission_count
      from entries
      group by version_id, version_no
    ), correct_answers as (
      select i.version_item_id, count(*) as correct_count
      from entries a
      join private.attempt_items i on i.attempt_id = a.attempt_id
      join private.attempt_answers r on r.attempt_id = i.attempt_id and r.attempt_item_id = i.id
      where r.is_correct is true
      group by i.version_item_id
    ), versions as (
      select v.version_no, v.submission_count, jsonb_agg(jsonb_build_object(
        'position', i.position,
        'correct_count', coalesce(c.correct_count, 0),
        'correct_percent', round(100.0 * coalesce(c.correct_count, 0) / v.submission_count, 2)
      ) order by i.position) as questions
      from version_totals v
      join private.quiz_version_items i on i.version_id = v.version_id
      left join correct_answers c on c.version_item_id = i.id
      group by v.version_id, v.version_no, v.submission_count
    )
    select to_jsonb(t) || jsonb_build_object('versions',
      coalesce((select jsonb_agg(to_jsonb(v) order by v.version_no desc) from versions v), '[]'::jsonb))
    from totals t
  );
end;
$$;

revoke all on function public.get_code_submission_stats(uuid, text, date, date, numeric, numeric)
  from public, anon, authenticated;
grant execute on function public.get_code_submission_stats(uuid, text, date, date, numeric, numeric)
  to authenticated;
