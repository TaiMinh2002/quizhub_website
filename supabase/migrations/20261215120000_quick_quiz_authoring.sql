-- Reuse one question bank per owner and subject for quizzes authored inline.
create table private.quick_quiz_banks (
  owner_id uuid not null references public.profiles(id),
  subject_id uuid not null references public.subjects(id),
  bank_id uuid not null unique references private.question_banks(id),
  primary key(owner_id, subject_id)
);

create table private.quick_quiz_requests (
  owner_id uuid not null references public.profiles(id),
  request_id uuid not null,
  payload_hash text not null,
  quiz_id uuid not null references public.quizzes(id),
  primary key(owner_id, request_id)
);

alter table private.quick_quiz_banks enable row level security;
alter table private.quick_quiz_requests enable row level security;
revoke all on private.quick_quiz_banks, private.quick_quiz_requests from public, anon, authenticated;

create function public.create_quiz_with_questions(
  p_request_id uuid, p_config jsonb, p_questions jsonb, p_publish boolean default false
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := private.creator_actor();
  v_subject uuid;
  v_bank uuid;
  v_quiz uuid;
  v_question jsonb;
  v_items jsonb := '[]';
  v_revision integer;
  v_hash text;
  v_request private.quick_quiz_requests;
begin
  if p_request_id is null or p_publish is null or p_questions is null
    or jsonb_typeof(p_questions) <> 'array' or octet_length(p_questions::text) > 4000000
  then raise exception 'VALIDATION_ERROR'; end if;
  if jsonb_array_length(p_questions) not between 1 and 100 then
    raise exception 'VALIDATION_ERROR';
  end if;

  perform private.validate_quiz_config(p_config);
  v_subject := (p_config->>'subject_id')::uuid;
  v_hash := encode(sha256(convert_to(jsonb_build_array(p_config, p_questions, p_publish)::text, 'UTF8')), 'hex');
  perform pg_advisory_xact_lock(hashtextextended('quick-quiz:' || v_actor::text, 0));

  select * into v_request from private.quick_quiz_requests
    where owner_id = v_actor and request_id = p_request_id;
  if found then
    if v_request.payload_hash <> v_hash then raise exception 'REVISION_CONFLICT'; end if;
    return v_request.quiz_id;
  end if;

  select m.bank_id into v_bank
  from private.quick_quiz_banks m
  join private.question_banks b on b.id = m.bank_id and b.archived_at is null
  where m.owner_id = v_actor and m.subject_id = v_subject;

  if v_bank is null then
    v_bank := public.create_question_bank(v_subject, 'Câu hỏi soạn trong đề', '');
    insert into private.quick_quiz_banks(owner_id, subject_id, bank_id)
    values(v_actor, v_subject, v_bank)
    on conflict(owner_id, subject_id) do update set bank_id = excluded.bank_id;
  end if;

  v_quiz := public.create_quiz_draft(p_config);
  for v_question in select value from jsonb_array_elements(p_questions) loop
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'question_id', public.save_question(v_bank, null, v_question, null)->>'id'
    ));
  end loop;
  v_revision := public.save_quiz_draft(v_quiz, p_config, v_items, 1);
  if p_publish then
    perform public.publish_quiz(v_quiz, v_revision);
  end if;

  insert into private.quick_quiz_requests(owner_id, request_id, payload_hash, quiz_id)
  values(v_actor, p_request_id, v_hash, v_quiz);
  return v_quiz;
end;
$$;

revoke all on function public.create_quiz_with_questions(uuid,jsonb,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.create_quiz_with_questions(uuid,jsonb,jsonb,boolean) to authenticated;
