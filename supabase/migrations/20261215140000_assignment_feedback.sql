create table private.assignment_feedback (
  attempt_id uuid primary key references private.quiz_attempts(id) on delete cascade,
  general_comment text not null check (char_length(general_comment) <= 2000),
  item_comments jsonb not null check (jsonb_typeof(item_comments) = 'object'),
  revision integer not null check (revision > 0)
);
alter table private.assignment_feedback enable row level security;
revoke all on private.assignment_feedback from public, anon, authenticated;

create function private.lock_assignment_submission(
  p_class_id uuid, p_assignment_id uuid, p_attempt_id uuid
) returns private.quiz_attempts language plpgsql security definer set search_path='' as $$
declare
  v_assignment private.assignments;
  v_attempt private.quiz_attempts;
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

  return v_attempt;
end;
$$;

create or replace function public.get_assignment_submission(
  p_class_id uuid, p_assignment_id uuid, p_attempt_id uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_assignment private.assignments;
  v_attempt private.quiz_attempts;
  v_student text;
  v_payload jsonb;
  v_feedback private.assignment_feedback;
begin
  v_attempt := private.lock_assignment_submission(p_class_id, p_assignment_id, p_attempt_id);
  select * into strict v_assignment from private.assignments where id = v_attempt.assignment_id;
  select * into v_feedback from private.assignment_feedback where attempt_id = v_attempt.id;
  select display_name into strict v_student from public.profiles where id = v_attempt.user_id;
  v_payload := private.base_attempt_payload(v_attempt.id);

  return jsonb_build_object(
    'student_name', v_student,
    'review_policy', (select review_policy from public.quiz_versions where id = v_attempt.version_id),
    'feedback', jsonb_build_object(
      'revision', coalesce(v_feedback.revision, 0),
      'general_comment', coalesce(v_feedback.general_comment, ''),
      'item_comments', coalesce(v_feedback.item_comments, '{}'::jsonb)
    ),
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

create function public.save_assignment_feedback(
  p_class_id uuid, p_assignment_id uuid, p_attempt_id uuid,
  p_expected_revision integer, p_general_comment text, p_item_comments jsonb
) returns integer language plpgsql security definer set search_path='' as $$
declare
  v_attempt private.quiz_attempts;
  v_current private.assignment_feedback;
  v_general text;
  v_comments jsonb;
begin
  v_attempt := private.lock_assignment_submission(p_class_id, p_assignment_id, p_attempt_id);
  if p_expected_revision is null or p_expected_revision < 0
    or p_general_comment is null or char_length(p_general_comment) > 2000
    or p_item_comments is null or jsonb_typeof(p_item_comments) <> 'object'
    or octet_length(p_item_comments::text) > 410000
  then raise exception 'VALIDATION_ERROR'; end if;

  if exists (
    select 1 from jsonb_each(p_item_comments) x(id, comment)
    where jsonb_typeof(x.comment) <> 'string'
      or char_length(x.comment #>> '{}') > 1000
      or not exists (
        select 1 from private.attempt_items i
        where i.attempt_id = v_attempt.id and i.id::text = x.id
      )
  ) then raise exception 'VALIDATION_ERROR'; end if;

  v_general := btrim(p_general_comment, E' \n\r\t');
  select coalesce(jsonb_object_agg(id, clean), '{}'::jsonb) into v_comments
  from (
    select id, btrim(comment, E' \n\r\t') as clean
    from jsonb_each_text(p_item_comments) x(id, comment)
  ) cleaned
  where clean <> '';

  select * into v_current from private.assignment_feedback where attempt_id = v_attempt.id;
  if found and v_current.general_comment = v_general and v_current.item_comments = v_comments then
    return v_current.revision;
  end if;
  if p_expected_revision <> coalesce(v_current.revision, 0) then
    raise exception 'REVISION_CONFLICT';
  end if;

  insert into private.assignment_feedback(attempt_id, general_comment, item_comments, revision)
    values(v_attempt.id, v_general, v_comments, p_expected_revision + 1)
  on conflict (attempt_id) do update set general_comment = excluded.general_comment,
    item_comments = excluded.item_comments, revision = excluded.revision;
  return p_expected_revision + 1;
end;
$$;

revoke all on function private.lock_assignment_submission(uuid,uuid,uuid) from public, anon, authenticated;
revoke all on function public.save_assignment_feedback(uuid,uuid,uuid,integer,text,jsonb) from public, anon, authenticated;
grant execute on function public.save_assignment_feedback(uuid,uuid,uuid,integer,text,jsonb) to authenticated;

create or replace function public.get_attempt_result(p_attempt_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts:=private.lock_my_attempt(p_attempt_id);v_now timestamptz:=clock_timestamp();v_result jsonb;v_payload jsonb;v_feedback jsonb;
begin
 if v_attempt.status='in_progress' then
  if private.attempt_blocked(v_attempt) then
   perform private.revoke_attempt(p_attempt_id,v_now);
   perform private.finalize_attempt(p_attempt_id,'expired',v_now);
  elsif v_attempt.deadline_at is not null and v_now>=v_attempt.deadline_at then perform private.finalize_attempt(p_attempt_id,'expired',v_now); end if;
 end if;
 v_result:=private.attempt_summary(p_attempt_id);
 if not (v_result->>'review_available')::boolean then return v_result; end if;
 if v_attempt.assignment_id is not null and v_attempt.status='submitted' then
  select jsonb_build_object('general_comment',general_comment,'item_comments',item_comments)
    into v_feedback
    from private.assignment_feedback
    where attempt_id=p_attempt_id and (general_comment<>'' or item_comments<>'{}'::jsonb);
  if v_feedback is not null then v_result:=v_result||jsonb_build_object('teacher_feedback',v_feedback); end if;
 end if;
 v_payload:=private.attempt_payload(p_attempt_id);
 return v_result||jsonb_build_object('groups',v_payload->'groups','items',(
 select coalesce(jsonb_agg(item||jsonb_build_object('answer_key',k.key_snapshot,'explanation',k.explanation_snapshot,'is_correct',r.is_correct,'earned_points',r.earned_points) order by ord),'[]'::jsonb)
 from jsonb_array_elements(v_payload->'items') with ordinality x(item,ord) join private.attempt_items a on a.id=(item->>'id')::uuid and a.attempt_id=p_attempt_id join private.quiz_version_keys k on k.version_item_id=a.version_item_id join private.attempt_answers r on r.attempt_id=p_attempt_id and r.attempt_item_id=a.id));
end; $$;
