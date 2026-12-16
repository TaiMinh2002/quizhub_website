-- Export one batch of authorized code submissions in quiz-version question order.
create function public.export_code_submissions(
  p_quiz_id uuid,
  p_before_submitted_at timestamptz default null,
  p_before_attempt_id uuid default null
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
      select a.id, a.user_id, a.submitted_at, a.score_10, a.version_id
      from private.code_submissions(p_quiz_id, v_owner) a
      where p_before_submitted_at is null or
        (a.submitted_at, a.id) < (p_before_submitted_at, p_before_attempt_id)
      order by a.submitted_at desc, a.id desc
      limit 100
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'attempt_id', a.id,
      'student_name', p.display_name,
      'submitted_at', a.submitted_at,
      'version_no', v.version_no,
      'score_10', a.score_10,
      'question_scores', (
        select jsonb_agg(answer.earned_points order by item.position)
        from private.quiz_version_items item
        left join private.attempt_items ai
          on ai.version_item_id = item.id and ai.attempt_id = a.id
        left join private.attempt_answers answer
          on answer.attempt_id = a.id and answer.attempt_item_id = ai.id
        where item.version_id = a.version_id
      )
    ) order by a.submitted_at desc, a.id desc), '[]'::jsonb)
    from page a
    join public.profiles p on p.id = a.user_id
    join public.quiz_versions v on v.id = a.version_id
  );
end;
$$;

revoke all on function public.export_code_submissions(uuid, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.export_code_submissions(uuid, timestamptz, uuid) to authenticated;
