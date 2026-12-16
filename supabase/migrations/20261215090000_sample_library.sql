-- Catalog entries are registered only by the operator, within the import transaction.
-- Titles, tags, ownership and visibility never grant an exemption.
create table private.sample_banks (
  bank_id uuid primary key references private.question_banks(id),
  batch text not null,
  subject_id uuid not null references public.subjects(id),
  unique(batch, subject_id)
);
create table private.sample_quizzes (
  quiz_id uuid primary key references public.quizzes(id),
  batch text not null,
  path_id uuid not null references private.study_paths(id),
  section text not null,
  variant smallint not null default 1 check (variant > 0),
  registered_at timestamptz not null default now(),
  unique(batch, path_id, section, variant)
);
create table private.sample_questions (
  question_id uuid primary key references private.questions(id),
  quiz_id uuid not null references private.sample_quizzes(quiz_id)
);
create index sample_questions_quiz_idx on private.sample_questions(quiz_id);
alter table private.sample_banks enable row level security;
alter table private.sample_quizzes enable row level security;
alter table private.sample_questions enable row level security;
revoke all on private.sample_banks, private.sample_quizzes, private.sample_questions
  from public, anon, authenticated;

create or replace function public.create_question_bank(p_subject_id uuid,p_title text,p_description text default '') returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_id uuid;
begin
 perform private.assert_subject(p_subject_id);
 if p_title is null or char_length(btrim(p_title)) not between 2 and 150 or p_description is null or char_length(p_description)>1000 then raise exception 'VALIDATION_ERROR'; end if;
 if (select count(*) from private.question_banks b where owner_id=v_actor
     and not exists(select 1 from private.sample_banks s where s.bank_id=b.id))>=50 then raise exception 'QUOTA_EXCEEDED'; end if;
 insert into private.question_banks(owner_id,subject_id,title,description) values(v_actor,p_subject_id,btrim(p_title),p_description) returning id into v_id;
 return v_id;
end; $$;

create or replace function public.create_quiz_draft(p_config jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_id uuid;
begin
 perform private.validate_quiz_config(p_config);
 if (select count(*) from public.quizzes q where owner_id=v_actor
     and not exists(select 1 from private.sample_quizzes s where s.quiz_id=q.id))>=100 then raise exception 'QUOTA_EXCEEDED'; end if;
 insert into public.quizzes(owner_id) values(v_actor) returning id into v_id;
 insert into private.quiz_drafts(quiz_id,config) values(v_id,p_config);
 return v_id;
end; $$;

create or replace function public.save_question(p_bank_id uuid,p_question_id uuid,p_payload jsonb,p_expected_revision integer default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_bank private.question_banks;v_id uuid:=coalesce(p_question_id,gen_random_uuid());v_revision integer;v_topic uuid;v_group uuid;
begin
 v_bank:=private.assert_bank(p_bank_id,v_actor);perform private.assert_subject(v_bank.subject_id);perform private.validate_question(p_payload);
 v_topic:=(p_payload->>'topic_id')::uuid;v_group:=(p_payload->>'group_id')::uuid;
 if v_topic is not null and not exists(select 1 from public.topics where id=v_topic and subject_id=v_bank.subject_id and public.is_topic_visible(id)) then raise exception 'INVALID_TOPIC'; end if;
 if v_group is not null and not exists(select 1 from private.question_groups where id=v_group and bank_id=p_bank_id and archived_at is null) then raise exception 'INVALID_GROUP'; end if;
 if p_question_id is not null then
  select revision into v_revision from private.questions where id=p_question_id and bank_id=p_bank_id and archived_at is null;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_expected_revision is distinct from v_revision then raise exception 'REVISION_CONFLICT'; end if;
 elsif (select count(*) from private.questions q join private.question_banks b on b.id=q.bank_id where b.owner_id=v_actor
     and not exists(select 1 from private.sample_questions s where s.question_id=q.id))>=5000 then raise exception 'QUOTA_EXCEEDED'; end if;
 insert into private.questions(id,bank_id,topic_id,group_id,type,content,options,tags,difficulty,points)
 values(v_id,p_bank_id,v_topic,v_group,p_payload->>'type',p_payload->'content',p_payload->'options',array(select btrim(value) from jsonb_array_elements_text(coalesce(p_payload->'tags','[]'::jsonb))),p_payload->>'difficulty',(p_payload->>'points')::integer)
 on conflict(id) do update set topic_id=excluded.topic_id,group_id=excluded.group_id,type=excluded.type,content=excluded.content,options=excluded.options,tags=excluded.tags,difficulty=excluded.difficulty,points=excluded.points,revision=private.questions.revision+1,updated_at=clock_timestamp() returning revision into v_revision;
 insert into private.answer_keys(question_id,key,explanation) values(v_id,p_payload->'answer_key',p_payload->'explanation') on conflict(question_id) do update set key=excluded.key,explanation=excluded.explanation;
 return jsonb_build_object('id',v_id,'revision',v_revision);
exception when invalid_text_representation then raise exception 'VALIDATION_ERROR';
end; $$;

create or replace function public.publish_quiz(p_quiz_id uuid,p_expected_revision integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_quiz public.quizzes;v_draft private.quiz_drafts;v_config jsonb;v_source jsonb;v_fingerprint text;v_version uuid;v_no integer;v_count integer;v_total integer;v_row record;v_group uuid;v_item uuid;
begin
 v_quiz:=private.assert_quiz(p_quiz_id,v_actor);
 select * into v_draft from private.quiz_drafts where quiz_id=p_quiz_id;
 if p_expected_revision is distinct from v_draft.revision then raise exception 'REVISION_CONFLICT'; end if;
 v_config:=v_draft.config;perform private.validate_quiz_config(v_config);
 select count(*),sum(coalesce(i.points_override,q.points)) into v_count,v_total from private.quiz_draft_items i join private.questions q on q.id=i.question_id where i.quiz_id=p_quiz_id;
 if v_count not between 1 and 100 then raise exception 'EMPTY_QUIZ'; end if;
 if exists(select 1 from private.quiz_draft_items i join private.questions q on q.id=i.question_id where i.quiz_id=p_quiz_id and q.group_id is not null group by q.group_id having max(i.position)-min(i.position)+1<>count(*)) then raise exception 'GROUP_NOT_CONTIGUOUS'; end if;
 for v_row in select q.*,k.key as answer_key,k.explanation,b.owner_id,b.subject_id,b.archived_at as bank_archived,g.archived_at as group_archived from private.quiz_draft_items i join private.questions q on q.id=i.question_id join private.question_banks b on b.id=q.bank_id join private.answer_keys k on k.question_id=q.id left join private.question_groups g on g.id=q.group_id where i.quiz_id=p_quiz_id loop
  if v_row.owner_id<>v_actor then raise exception 'NOT_FOUND'; end if;
  if v_row.subject_id<>(v_config->>'subject_id')::uuid then raise exception 'SUBJECT_MISMATCH'; end if;
  if v_row.archived_at is not null or v_row.bank_archived is not null or v_row.group_archived is not null then raise exception 'SOURCE_ARCHIVED'; end if;
  if v_row.topic_id is not null and not exists(select 1 from public.topics where id=v_row.topic_id and subject_id=v_row.subject_id and public.is_topic_visible(id)) then raise exception 'INVALID_TOPIC'; end if;
  perform private.validate_question(jsonb_build_object('type',v_row.type,'content',v_row.content,'options',v_row.options,'difficulty',v_row.difficulty,'points',v_row.points,'answer_key',v_row.answer_key,'explanation',v_row.explanation,'tags',to_jsonb(v_row.tags)));
 end loop;
 select jsonb_agg(jsonb_build_object('question',to_jsonb(q)-array['revision','updated_at','created_at'],'key',to_jsonb(k),'points_override',i.points_override,'group',to_jsonb(g)-array['revision','updated_at']) order by i.position) into v_source
 from private.quiz_draft_items i join private.questions q on q.id=i.question_id join private.answer_keys k on k.question_id=q.id left join private.question_groups g on g.id=q.group_id where i.quiz_id=p_quiz_id;
 if octet_length(v_source::text)>4000000 then raise exception 'PAYLOAD_TOO_LARGE'; end if;
 v_fingerprint:=encode(sha256(convert_to(v_config::text||v_source::text,'UTF8')),'hex');
 if exists(select 1 from public.quiz_versions where id=v_quiz.current_version_id and source_fingerprint=v_fingerprint) then
  return jsonb_build_object('version_id',v_quiz.current_version_id,'unchanged',true,'revision',v_draft.revision);
 end if;
 -- Only the first version of a fully registered practice set is a catalog import.
 if v_quiz.current_version_id is not null or v_config->>'mode' <> 'practice'
    or v_config->>'visibility' <> 'public'
    or not exists(select 1 from private.sample_quizzes where quiz_id=p_quiz_id)
    or exists(select 1 from public.quiz_versions where quiz_id=p_quiz_id)
    or exists(select 1 from private.quiz_draft_items d where d.quiz_id=p_quiz_id
      and not exists(select 1 from private.sample_questions s
        where s.question_id=d.question_id and s.quiz_id=d.quiz_id))
 then
   perform private.consume_authoring_rate(v_actor,'publish',30);
 end if;
 select coalesce(max(version_no),0)+1 into v_no from public.quiz_versions where quiz_id=p_quiz_id;
 insert into public.quiz_versions(quiz_id,version_no,title,description,subject_id,difficulty,mode,visibility,duration_seconds,max_attempts,opens_at,closes_at,review_policy,shuffle_questions,shuffle_options,passing_score,leaderboard_enabled,allow_report,question_count,total_points,source_fingerprint)
 values(p_quiz_id,v_no,btrim(v_config->>'title'),v_config->>'description',(v_config->>'subject_id')::uuid,v_config->>'difficulty',v_config->>'mode',v_config->>'visibility',(v_config->>'duration_seconds')::integer,(v_config->>'max_attempts')::integer,(v_config->>'opens_at')::timestamptz,(v_config->>'closes_at')::timestamptz,v_config->>'review_policy',(v_config->>'shuffle_questions')::boolean,(v_config->>'shuffle_options')::boolean,(v_config->>'passing_score')::numeric,(v_config->>'leaderboard_enabled')::boolean,(v_config->>'allow_report')::boolean,v_count,v_total,v_fingerprint) returning id into v_version;
 insert into private.quiz_version_groups(version_id,source_group_id,title,passage_snapshot)
 select distinct v_version,g.id,g.title,g.passage_blocks from private.quiz_draft_items i join private.questions q on q.id=i.question_id join private.question_groups g on g.id=q.group_id where i.quiz_id=p_quiz_id;
 for v_row in select q.*,i.position,i.points_override,k.key,k.explanation,t.name as topic_label from private.quiz_draft_items i join private.questions q on q.id=i.question_id join private.answer_keys k on k.question_id=q.id left join public.topics t on t.id=q.topic_id where i.quiz_id=p_quiz_id order by i.position loop
  v_group:=null;
  if v_row.group_id is not null then select id into v_group from private.quiz_version_groups where version_id=v_version and source_group_id=v_row.group_id; end if;
  insert into private.quiz_version_items(version_id,source_question_id,group_version_id,topic_id,topic_label,type,content_snapshot,options_snapshot,tags,position,difficulty,points)
  values(v_version,v_row.id,v_group,v_row.topic_id,v_row.topic_label,v_row.type,v_row.content,v_row.options,v_row.tags,v_row.position,v_row.difficulty,coalesce(v_row.points_override,v_row.points)) returning id into v_item;
  insert into private.quiz_version_keys(version_item_id,key_snapshot,explanation_snapshot) values(v_item,v_row.key,v_row.explanation);
 end loop;
 -- Every new publication invalidates old code/grants. Existing attempts are preserved in Phase 3.
 delete from private.quiz_access_codes where quiz_id=p_quiz_id;
 update private.quiz_access_grants set revoked_at=clock_timestamp() where quiz_id=p_quiz_id and revoked_at is null;
 update public.quizzes set current_version_id=v_version,lifecycle='published' where id=p_quiz_id;
 update private.quiz_drafts set revision=revision+1,updated_at=clock_timestamp() where quiz_id=p_quiz_id;
 return jsonb_build_object('version_id',v_version,'version_no',v_no,'unchanged',false,'revision',v_draft.revision+1);
end; $$;

-- Sections can share individual topics across levels. Keep catalog sets in their
-- assigned path, while ordinary teachers retain topic-based discovery.
create or replace function public.list_study_quizzes(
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
    left join private.sample_quizzes library on library.quiz_id=q.id
    where (library.quiz_id is null or
      (library.path_id=p.id and (p_section is null or library.section=p_section)))
      and q.lifecycle='published' and q.moderation_status='visible' and v.visibility='public'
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
