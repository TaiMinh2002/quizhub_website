-- Starting an unlisted attempt outside a class requires a code grant for
-- everyone except the quiz owner. The immutable version preserves that scope.
create function private.code_submissions(p_quiz_id uuid, p_owner_id uuid)
returns setof private.quiz_attempts
language sql stable security definer set search_path='' as $$
  select a.* from private.quiz_attempts a
  join public.quiz_versions v on v.id = a.version_id and v.quiz_id = a.quiz_id
  where a.quiz_id = p_quiz_id and a.user_id <> p_owner_id
    and a.assignment_id is null and a.status = 'submitted'
    and v.visibility = 'unlisted';
$$;

create function private.require_code_submission_owner(p_quiz_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := private.require_active();
begin
  perform pg_advisory_xact_lock_shared(hashtextextended('actor-access:' || v_actor::text, 0));
  perform pg_advisory_xact_lock_shared(hashtextextended('quiz-access:' || p_quiz_id::text, 0));
  perform private.require_active();
  if not exists (
    select 1 from public.quizzes q
    where q.id = p_quiz_id and q.owner_id = v_actor and q.moderation_status = 'visible'
  ) then raise exception 'NOT_FOUND'; end if;
  return v_actor;
end;
$$;

create function public.list_code_submissions(p_quiz_id uuid, p_offset integer default 0, p_limit integer default 24)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_owner uuid := private.require_code_submission_owner(p_quiz_id);
begin
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit not between 1 and 50 then
    raise exception 'VALIDATION_ERROR';
  end if;
  return (
    with entries as materialized (select * from private.code_submissions(p_quiz_id, v_owner))
    select jsonb_build_object('total', (select count(*) from entries), 'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'attempt_id', a.id, 'student_name', p.display_name, 'submitted_at', a.submitted_at,
        'score_10', a.score_10, 'version_no', v.version_no
      ) order by a.submitted_at desc, a.id desc), '[]'::jsonb)
      from (select * from entries order by submitted_at desc, id desc limit p_limit offset p_offset) a
      join public.profiles p on p.id = a.user_id
      join public.quiz_versions v on v.id = a.version_id
    ))
  );
end;
$$;

create function public.get_code_submission(p_quiz_id uuid, p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_owner uuid := private.require_code_submission_owner(p_quiz_id);
  v_attempt private.quiz_attempts;
  v_payload jsonb;
begin
  select * into v_attempt from private.code_submissions(p_quiz_id, v_owner) a where a.id = p_attempt_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_payload := private.base_attempt_payload(v_attempt.id);
  return jsonb_build_object(
    'student_name', (select display_name from public.profiles where id = v_attempt.user_id),
    'title', v_payload->'title',
    'version_no', v_payload->'version_no',
    'submitted_at', v_attempt.submitted_at,
    'score_10', v_attempt.score_10,
    'raw_score', v_attempt.raw_score,
    'max_score', v_attempt.max_score,
    'groups', v_payload->'groups',
    'items', (
      select coalesce(jsonb_agg(
        (x.item - 'flagged') || jsonb_build_object(
          'is_correct', answer.is_correct, 'earned_points', answer.earned_points
        ) order by x.position), '[]'::jsonb)
      from jsonb_array_elements(v_payload->'items') with ordinality x(item,position)
      join private.attempt_answers answer
        on answer.attempt_id = v_attempt.id and answer.attempt_item_id = (x.item->>'id')::uuid
    )
  );
end;
$$;

revoke all on function private.code_submissions(uuid,uuid), private.require_code_submission_owner(uuid)
  from public, anon, authenticated;
revoke all on function public.list_code_submissions(uuid,integer,integer), public.get_code_submission(uuid,uuid)
  from public, anon, authenticated;
grant execute on function public.list_code_submissions(uuid,integer,integer), public.get_code_submission(uuid,uuid)
  to authenticated;
