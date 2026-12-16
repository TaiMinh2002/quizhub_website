-- Read one submitted attempt in its assigned class. The learner review policy
-- continues to govern the separate learner result RPC.
create function public.get_assignment_submission(
  p_class_id uuid, p_assignment_id uuid, p_attempt_id uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_assignment private.assignments;
  v_attempt private.quiz_attempts;
  v_student text;
  v_payload jsonb;
begin
  perform private.require_teacher();
  select * into v_assignment from private.assignments
    where id = p_assignment_id and class_id = p_class_id;
  if not found then raise exception 'NOT_FOUND'; end if;

  perform pg_advisory_xact_lock_shared(hashtextextended('quiz-access:' || v_assignment.quiz_id::text, 0));
  perform private.own_class(p_class_id);

  select qa.* into v_attempt
  from private.quiz_attempts qa
  join public.quizzes q on q.id = qa.quiz_id and q.moderation_status = 'visible'
  join private.assignment_members m on m.assignment_id = qa.assignment_id and m.user_id = qa.user_id
  where qa.id = p_attempt_id and qa.assignment_id = v_assignment.id
    and qa.quiz_id = v_assignment.quiz_id and qa.version_id = v_assignment.quiz_version_id
    and qa.status = 'submitted';
  if not found then raise exception 'NOT_FOUND'; end if;

  select display_name into strict v_student from public.profiles where id = v_attempt.user_id;
  v_payload := private.base_attempt_payload(v_attempt.id);

  return jsonb_build_object(
    'student_name', v_student,
    'assignment_title', v_assignment.title,
    'version_no', v_payload->'version_no',
    'submitted_at', v_attempt.submitted_at,
    'score_10', v_attempt.score_10,
    'raw_score', v_attempt.raw_score,
    'max_score', v_attempt.max_score,
    'groups', v_payload->'groups',
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', item->'id',
        'type', item->'type',
        'content', item->'content',
        'group_id', item->'group_id',
        'points', item->'points',
        'options', item->'options',
        'response', answer.response,
        'is_correct', answer.is_correct,
        'earned_points', answer.earned_points
      ) order by position), '[]'::jsonb)
      from jsonb_array_elements(v_payload->'items') with ordinality x(item,position)
      join private.attempt_answers answer
        on answer.attempt_id = v_attempt.id and answer.attempt_item_id = (item->>'id')::uuid
    )
  );
end;
$$;

revoke all on function public.get_assignment_submission(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.get_assignment_submission(uuid,uuid,uuid) to authenticated;
