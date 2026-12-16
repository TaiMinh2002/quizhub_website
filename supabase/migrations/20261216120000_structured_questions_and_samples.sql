alter table private.questions drop constraint questions_type_check;
alter table private.questions add constraint questions_type_check
  check(type in ('single_choice','multiple_choice','true_false','fill_blank','matching','ordering'));

-- Independent validation for complete submissions. Partial picks remain local
-- until every ordering slot or every matching pair has been selected.
create function private.valid_structured_response(p_type text,p_options jsonb,p_response jsonb,p_complete boolean default true)
returns boolean language plpgsql immutable set search_path='' as $$
declare v_size integer;
begin
  if jsonb_typeof(p_response) is distinct from 'object' then return false; end if;
  if p_type='ordering' then
    if (p_response-'order_ids')<>'{}'::jsonb or jsonb_typeof(p_response->'order_ids') is distinct from 'array'
    then return false; end if;
    v_size:=jsonb_array_length(p_options);
    return jsonb_array_length(p_response->'order_ids')=v_size
      and (select count(distinct id) from jsonb_array_elements_text(p_response->'order_ids') a(id))=v_size
      and not exists(select 1 from jsonb_array_elements(p_response->'order_ids') a(value)
        where jsonb_typeof(a.value)<>'string' or not exists(
          select 1 from jsonb_array_elements(p_options) o where o->'id'=a.value));
  elsif p_type='matching' then
    if (p_response-'pairs')<>'{}'::jsonb or jsonb_typeof(p_response->'pairs') is distinct from 'object'
    then return false; end if;
    v_size:=jsonb_array_length(p_options)/2;
    return (select count(*) from jsonb_each(p_response->'pairs')) between (case when p_complete then v_size else 1 end) and v_size
      and (select count(distinct value)=count(*) from jsonb_each(p_response->'pairs'))
      and not exists(select 1 from jsonb_each(p_response->'pairs') a(key,value)
        where jsonb_typeof(a.value)<>'string'
          or not exists(select 1 from jsonb_array_elements(p_options) o where o->>'side'='left' and o->>'id'=a.key)
          or not exists(select 1 from jsonb_array_elements(p_options) o where o->>'side'='right' and o->'id'=a.value));
  end if;
  return false;
end;
$$;

alter function private.validate_question(jsonb) rename to validate_objective_question;
create function private.validate_question(p_payload jsonb) returns void language plpgsql set search_path='' as $$
declare
  v_type text:=p_payload->>'type';
  v_options jsonb:=p_payload->'options';
  v_plain jsonb;
  v_count integer;
begin
  if v_type is null or v_type not in ('ordering','matching') then
    perform private.validate_objective_question(p_payload);
    return;
  end if;
  if octet_length(p_payload::text)>100000 or jsonb_typeof(v_options) is distinct from 'array'
  then raise exception 'VALIDATION_ERROR'; end if;
  v_count:=jsonb_array_length(v_options);
  if v_count not between 2 and 8 then raise exception 'VALIDATION_ERROR'; end if;
  if v_type='matching' then
    if v_count%2<>0 or v_count<4
      or exists(select 1 from jsonb_array_elements(v_options) o where coalesce(o->>'side','') not in ('left','right'))
      or (select count(*) from jsonb_array_elements(v_options) o where o->>'side'='left')<>v_count/2
    then raise exception 'VALIDATION_ERROR'; end if;
  elsif exists(select 1 from jsonb_array_elements(v_options) o where o ? 'side') then
    raise exception 'VALIDATION_ERROR';
  end if;
  if not private.valid_structured_response(v_type,v_options,p_payload->'answer_key')
  then raise exception 'VALIDATION_ERROR'; end if;
  select jsonb_agg(value-'side' order by ord) into v_plain from jsonb_array_elements(v_options) with ordinality o(value,ord);
  -- Keep the existing limits for blocks, tags, UUIDs, lengths and uniqueness.
  perform private.validate_objective_question(
    p_payload || jsonb_build_object('type',case when v_count<=6 then 'single_choice' else 'multiple_choice' end,
      'options',v_plain,'answer_key',jsonb_build_object('option_ids',case when v_count<=6
        then jsonb_build_array(v_plain->0->'id') else jsonb_build_array(v_plain->0->'id',v_plain->1->'id') end)));
end;
$$;
revoke all on function private.valid_structured_response(text,jsonb,jsonb,boolean),private.validate_question(jsonb)
from public,anon,authenticated;


create or replace function private.validate_attempt_changes(p_id uuid,p_changes jsonb) returns void language plpgsql security definer set search_path='' as $$
declare v_change jsonb;v_response jsonb;v_type text;v_options jsonb;v_count integer;v_value jsonb;v_item uuid;
begin
 if p_changes is null or jsonb_typeof(p_changes)<>'array' or octet_length(p_changes::text)>150000 then raise exception 'VALIDATION_ERROR'; end if;
 if jsonb_array_length(p_changes)>100 then raise exception 'VALIDATION_ERROR'; end if;
 for v_change in select value from jsonb_array_elements(p_changes) loop
  if jsonb_typeof(v_change)<>'object' or not(v_change ?& array['attempt_item_id','response','flagged']) or (v_change-array['attempt_item_id','response','flagged'])<>'{}'::jsonb then raise exception 'VALIDATION_ERROR'; end if;
  if jsonb_typeof(v_change->'attempt_item_id')<>'string' or jsonb_typeof(v_change->'flagged')<>'boolean' then raise exception 'VALIDATION_ERROR'; end if;
  v_item:=(v_change->>'attempt_item_id')::uuid;
  select i.type,i.options_snapshot into v_type,v_options from private.attempt_items a join private.quiz_version_items i on i.id=a.version_item_id where a.id=v_item and a.attempt_id=p_id;
  if not found then raise exception 'INVALID_ATTEMPT_ITEM'; end if;
  v_response:=v_change->'response';
  if v_response='null'::jsonb then continue; end if;
  if jsonb_typeof(v_response)<>'object' then raise exception 'VALIDATION_ERROR'; end if;
  if v_type in ('single_choice','multiple_choice') then
   if (v_response-'option_ids')<>'{}'::jsonb or not(v_response ? 'option_ids') or jsonb_typeof(v_response->'option_ids')<>'array' then raise exception 'VALIDATION_ERROR'; end if;
   v_count:=jsonb_array_length(v_response->'option_ids');
   if v_count<1 or v_count>8 or (v_type='single_choice' and v_count<>1) then raise exception 'VALIDATION_ERROR'; end if;
   for v_value in select value from jsonb_array_elements(v_response->'option_ids') loop
    if jsonb_typeof(v_value)<>'string' or not exists(select 1 from jsonb_array_elements(v_options) o where (o->>'id')::uuid=(v_value#>>'{}')::uuid) then raise exception 'VALIDATION_ERROR'; end if;
   end loop;
   if (select count(distinct value::uuid) from jsonb_array_elements_text(v_response->'option_ids'))<>v_count then raise exception 'VALIDATION_ERROR'; end if;
  elsif v_type in ('matching','ordering') then
   if not private.valid_structured_response(v_type,v_options,v_response,false) then raise exception 'VALIDATION_ERROR'; end if;
  elsif v_type='true_false' then
   if (v_response-'value')<>'{}'::jsonb or not(v_response ? 'value') or jsonb_typeof(v_response->'value')<>'boolean' then raise exception 'VALIDATION_ERROR'; end if;
  else
   if (v_response-'text')<>'{}'::jsonb or not(v_response ? 'text') or jsonb_typeof(v_response->'text')<>'string' or char_length(v_response->>'text')>200 or char_length(private.normalize_answer(v_response->>'text'))=0 then raise exception 'VALIDATION_ERROR'; end if;
  end if;
 end loop;
 if (select count(distinct (value->>'attempt_item_id')::uuid) from jsonb_array_elements(p_changes))<>jsonb_array_length(p_changes) then raise exception 'VALIDATION_ERROR'; end if;
exception when invalid_text_representation then raise exception 'VALIDATION_ERROR';
end; $$;

create or replace function private.finalize_attempt(p_id uuid,p_status text,p_cutoff timestamptz) returns void language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts;v_row record;v_correct boolean;v_raw integer:=0;v_right integer:=0;v_wrong integer:=0;v_blank integer:=0;v_score numeric;v_end timestamptz;v_passing numeric;v_expected integer;v_total_possible integer:=0;
begin
 select * into v_attempt from private.quiz_attempts where id=p_id for update;
 if not found or v_attempt.status<>'in_progress' then return; end if;
 if p_status not in ('submitted','expired') or p_cutoff is null then raise exception 'VALIDATION_ERROR'; end if;
 for v_row in select a.id as item_id,i.type,i.points,k.key_snapshot,r.response from private.attempt_items a join private.quiz_version_items i on i.id=a.version_item_id join private.quiz_version_keys k on k.version_item_id=i.id left join private.attempt_answers r on r.attempt_id=a.attempt_id and r.attempt_item_id=a.id where a.attempt_id=p_id loop
  v_correct:=null;v_total_possible:=v_total_possible+v_row.points;
  if v_row.response is null or v_row.response='null'::jsonb then v_blank:=v_blank+1;
  else
   if v_row.type in ('single_choice','multiple_choice') then
    v_correct:=(array(select value::uuid from jsonb_array_elements_text(v_row.response->'option_ids') order by value::uuid)=array(select value::uuid from jsonb_array_elements_text(v_row.key_snapshot->'option_ids') order by value::uuid));
   elsif v_row.type in ('ordering','matching') then v_correct:=v_row.response=v_row.key_snapshot;
   elsif v_row.type='true_false' then v_correct:=(v_row.response->'value')=(v_row.key_snapshot->'value');
   else v_correct:=exists(select 1 from jsonb_array_elements_text(v_row.key_snapshot->'accepted') x where private.normalize_answer(x,(v_row.key_snapshot->>'case_sensitive')::boolean)=private.normalize_answer(v_row.response->>'text',(v_row.key_snapshot->>'case_sensitive')::boolean));
   end if;
   if v_correct then v_raw:=v_raw+v_row.points;v_right:=v_right+1;else v_wrong:=v_wrong+1;end if;
  end if;
  insert into private.attempt_answers(attempt_id,attempt_item_id,earned_points,is_correct) values(p_id,v_row.item_id,case when v_correct then v_row.points else 0 end,v_correct)
  on conflict(attempt_id,attempt_item_id) do update set earned_points=excluded.earned_points,is_correct=excluded.is_correct;
 end loop;
 v_score:=round(10*v_raw::numeric/v_attempt.max_score,2);
 select passing_score into v_passing from public.quiz_versions where id=v_attempt.version_id;
 select count(*) into v_expected from private.attempt_items where attempt_id=p_id;
 if (v_right+v_wrong+v_blank) is distinct from v_expected or v_total_possible<>v_attempt.max_score then raise exception 'EXAM_INTEGRITY_ERROR'; end if;
 v_end:=greatest(v_attempt.started_at,least(p_cutoff,coalesce(v_attempt.deadline_at,p_cutoff),coalesce(v_attempt.revoked_at,p_cutoff)));
 update private.quiz_attempts set status=p_status,raw_score=v_raw,score_10=v_score,passed=v_score>=v_passing,
 correct_count=v_right,wrong_count=v_wrong,unanswered_count=v_blank,
 submitted_at=case when p_status='submitted' then p_cutoff else null end,finalized_at=clock_timestamp(),
 duration_seconds=floor(extract(epoch from (v_end-started_at)))::integer,revision=revision+1 where id=p_id;
end; $$;

create or replace function private.base_attempt_payload(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts;v_version public.quiz_versions;
begin
 select * into v_attempt from private.quiz_attempts where id=p_id;
 select * into v_version from public.quiz_versions where id=v_attempt.version_id;
 return jsonb_build_object('attempt_id',v_attempt.id,'quiz_id',v_attempt.quiz_id,'title',v_version.title,'version_no',v_version.version_no,'status',v_attempt.status,'revision',v_attempt.revision,'server_now',clock_timestamp(),'deadline_at',v_attempt.deadline_at,'started_at',v_attempt.started_at,
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'type',i.type,'content',i.content_snapshot,'group_id',i.group_version_id,'points',i.points,'options',coalesce((select jsonb_agg(jsonb_build_object('id',o.value->>'id','text',o.value->>'text') || case when i.type='matching' then jsonb_build_object('side',o.value->>'side') else '{}'::jsonb end order by ord.position) from unnest(a.option_order) with ordinality ord(id,position) join jsonb_array_elements(i.options_snapshot)o(value) on (o.value->>'id')::uuid=ord.id),'[]'::jsonb),'response',r.response,'flagged',coalesce(r.flagged,false)) order by a.display_order)
 from private.attempt_items a join private.quiz_version_items i on i.id=a.version_item_id left join private.attempt_answers r on r.attempt_id=a.attempt_id and r.attempt_item_id=a.id where a.attempt_id=p_id),'[]'::jsonb),
 'groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'title',g.title,'blocks',g.passage_snapshot) order by g.id) from private.quiz_version_groups g where g.version_id=v_attempt.version_id and exists(select 1 from private.attempt_items a join private.quiz_version_items i on i.id=a.version_item_id where a.attempt_id=p_id and i.group_version_id=g.id)),'[]'::jsonb));
end; $$;

alter table public.quiz_versions add column random_question_count integer
  check(random_question_count between 1 and question_count);
alter function private.validate_quiz_config(jsonb) rename to validate_base_quiz_config;
create function private.validate_quiz_config(p_config jsonb) returns void language plpgsql set search_path='' as $$
begin
  perform private.validate_base_quiz_config(p_config-'random_question_count');
  if p_config ? 'random_question_count' and p_config->'random_question_count'<>'null'::jsonb then
    if jsonb_typeof(p_config->'random_question_count')<>'number' or
      (p_config->>'random_question_count') !~ '^[0-9]{1,3}$'
    then raise exception 'VALIDATION_ERROR'; end if;
    if (p_config->>'random_question_count')::integer not between 1 and 100
    then raise exception 'VALIDATION_ERROR'; end if;
  end if;
end;
$$;
revoke all on function private.validate_quiz_config(jsonb) from public,anon,authenticated;


create or replace function public.publish_quiz(p_quiz_id uuid,p_expected_revision integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_quiz public.quizzes;v_draft private.quiz_drafts;v_config jsonb;v_source jsonb;v_fingerprint text;v_version uuid;v_no integer;v_count integer;v_total integer;v_row record;v_group uuid;v_item uuid;
begin
 v_quiz:=private.assert_quiz(p_quiz_id,v_actor);
 select * into v_draft from private.quiz_drafts where quiz_id=p_quiz_id;
 if p_expected_revision is distinct from v_draft.revision then raise exception 'REVISION_CONFLICT'; end if;
 v_config:=v_draft.config;perform private.validate_quiz_config(v_config);
 select count(*),sum(coalesce(i.points_override,q.points)) into v_count,v_total from private.quiz_draft_items i join private.questions q on q.id=i.question_id where i.quiz_id=p_quiz_id;
 if v_count not between 1 and 100 then raise exception 'EMPTY_QUIZ'; end if;
 if (v_config->>'random_question_count')::integer is not null and
   ((v_config->>'random_question_count')::integer>v_count or
    exists(select 1 from private.quiz_draft_items i join private.questions q on q.id=i.question_id
      where i.quiz_id=p_quiz_id and q.group_id is not null))
 then raise exception 'INVALID_QUIZ_SAMPLE'; end if;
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
 v_fingerprint:=encode(sha256(convert_to((case when v_config->>'random_question_count' is null then v_config-'random_question_count' else v_config end)::text||v_source::text,'UTF8')),'hex');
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
 insert into public.quiz_versions(quiz_id,version_no,title,description,subject_id,difficulty,mode,visibility,duration_seconds,max_attempts,opens_at,closes_at,review_policy,shuffle_questions,shuffle_options,passing_score,leaderboard_enabled,allow_report,question_count,total_points,source_fingerprint,random_question_count)
 values(p_quiz_id,v_no,btrim(v_config->>'title'),v_config->>'description',(v_config->>'subject_id')::uuid,v_config->>'difficulty',v_config->>'mode',v_config->>'visibility',(v_config->>'duration_seconds')::integer,(v_config->>'max_attempts')::integer,(v_config->>'opens_at')::timestamptz,(v_config->>'closes_at')::timestamptz,v_config->>'review_policy',(v_config->>'shuffle_questions')::boolean,(v_config->>'shuffle_options')::boolean,(v_config->>'passing_score')::numeric,(v_config->>'leaderboard_enabled')::boolean,(v_config->>'allow_report')::boolean,v_count,v_total,v_fingerprint,(v_config->>'random_question_count')::integer) returning id into v_version;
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

create or replace function public.start_attempt(p_quiz_id uuid,p_client_request_id uuid,p_assignment_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_quiz public.quizzes;v_version public.quiz_versions;v_attempt private.quiz_attempts;v_now timestamptz;v_deadline timestamptz;v_id uuid;v_scope text:=case when p_assignment_id is null then 'quiz:'||p_quiz_id::text else 'assignment:'||p_assignment_id::text end;v_assignment private.assignments;v_class private.classes;v_items uuid[];v_points integer;
begin
 if p_client_request_id is null or p_quiz_id is null then raise exception 'VALIDATION_ERROR'; end if;

 perform private.lock_attempt_access(p_quiz_id,v_actor,p_assignment_id);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('start:'||v_actor::text,0));
 perform private.require_active();
 if p_assignment_id is not null then
  select * into v_assignment from private.assignments where id=p_assignment_id and quiz_id=p_quiz_id;
  if not found then return jsonb_build_object('ok',false,'error','NOT_FOUND'); end if;
  perform private.lock_class(v_assignment.class_id);
  perform private.require_active();
  select * into v_assignment from private.assignments where id=p_assignment_id;
  select * into v_class from private.classes where id=v_assignment.class_id;
 end if;
 select a.* into v_attempt from private.attempt_start_requests r join private.quiz_attempts a on a.id=r.attempt_id where r.user_id=v_actor and r.request_id=p_client_request_id for update of a;
 if found then
  if v_attempt.quiz_id<>p_quiz_id or v_attempt.assignment_id is distinct from p_assignment_id then raise exception 'REQUEST_ID_REUSED'; end if;
  v_now:=clock_timestamp();
  if v_attempt.status='in_progress' and private.attempt_blocked(v_attempt) then perform private.revoke_attempt(v_attempt.id,v_now);perform private.finalize_attempt(v_attempt.id,'expired',v_now);
  elsif v_attempt.status='in_progress' and v_attempt.deadline_at<=v_now then perform private.finalize_attempt(v_attempt.id,'expired',v_now); end if;
  return private.attempt_summary(v_attempt.id)||jsonb_build_object('resumable',(select status='in_progress' from private.quiz_attempts where id=v_attempt.id));
 end if;
 if exists(select 1 from private.rate_limits where actor_id=v_actor and action='start_request' and window_start=date_trunc('hour',clock_timestamp()) and counter>=120) then return jsonb_build_object('ok',false,'error','RATE_LIMITED'); end if;
 perform private.consume_authoring_rate(v_actor,'start_request',120);
 -- Resume an already authorized attempt even after archive, code rotation or a new publication.
 select * into v_attempt from private.quiz_attempts where user_id=v_actor and scope_key=v_scope and status='in_progress' for update;
 if found then
  v_now:=clock_timestamp();
  if v_attempt.deadline_at is not null and v_attempt.deadline_at<=v_now then perform private.finalize_attempt(v_attempt.id,'expired',v_now);
  elsif not private.attempt_blocked(v_attempt) then
   insert into private.attempt_start_requests(user_id,request_id,attempt_id,quiz_id) values(v_actor,p_client_request_id,v_attempt.id,p_quiz_id);
   return private.attempt_summary(v_attempt.id)||jsonb_build_object('resumable',true);
  else
   perform private.revoke_attempt(v_attempt.id,v_now);
   perform private.finalize_attempt(v_attempt.id,'expired',v_now);
  end if;
 end if;
 select * into v_quiz from public.quizzes where id=p_quiz_id for update;
 if not found or v_quiz.lifecycle<>'published' or v_quiz.moderation_status<>'visible' then return jsonb_build_object('ok',false,'error','QUIZ_NOT_PUBLISHED','server_now',clock_timestamp()); end if;
 if p_assignment_id is not null then
  if not private.assignment_access(p_assignment_id,v_actor) then return jsonb_build_object('ok',false,'error','NOT_FOUND'); end if;
  if v_class.status<>'active' or v_assignment.status<>'active' then return jsonb_build_object('ok',false,'error','ASSIGNMENT_CLOSED'); end if;
  select * into v_version from public.quiz_versions where id=v_assignment.quiz_version_id;
 else select * into v_version from public.quiz_versions where id=v_quiz.current_version_id; end if;
 if not exists(select 1 from public.profiles where id=v_quiz.owner_id and status='active') then return jsonb_build_object('ok',false,'error','NOT_FOUND'); end if;
 if not exists(select 1 from public.subjects s join public.categories c on c.id=s.category_id where s.id=v_version.subject_id and s.is_active and c.is_active) then return jsonb_build_object('ok',false,'error','INVALID_SUBJECT'); end if;
 v_now:=clock_timestamp();
 if p_assignment_id is null and v_version.visibility<>'public' and v_quiz.owner_id<>v_actor and not(v_version.visibility='unlisted' and exists(select 1 from private.quiz_access_grants where quiz_id=p_quiz_id and user_id=v_actor and revoked_at is null and (expires_at is null or expires_at>v_now))) then return jsonb_build_object('ok',false,'error','NOT_FOUND'); end if;
 if p_assignment_id is not null and v_assignment.opens_at is not null and v_now<v_assignment.opens_at then return jsonb_build_object('ok',false,'error','QUIZ_NOT_OPEN'); end if;
 if p_assignment_id is not null and v_now>=v_assignment.closes_at then return jsonb_build_object('ok',false,'error','ASSIGNMENT_CLOSED'); end if;
 if v_version.opens_at is not null and v_now<v_version.opens_at then return jsonb_build_object('ok',false,'error','QUIZ_NOT_OPEN'); end if;
 if v_version.closes_at is not null and v_now>=v_version.closes_at then return jsonb_build_object('ok',false,'error','QUIZ_CLOSED'); end if;
 insert into private.attempt_scopes(user_id,scope_key) values(v_actor,v_scope) on conflict do nothing;
 perform 1 from private.attempt_scopes where user_id=v_actor and scope_key=v_scope for update;
 if v_version.max_attempts is not null and (select count(*) from private.quiz_attempts where user_id=v_actor and scope_key=v_scope)>=v_version.max_attempts then return jsonb_build_object('ok',false,'error','ATTEMPT_LIMIT_REACHED'); end if;
 -- Limit successful starts; no polling/realtime timer traffic is needed.
 if exists(select 1 from private.rate_limits where actor_id=v_actor and action='start_attempt' and window_start=date_trunc('hour',clock_timestamp()) and counter>=60) then return jsonb_build_object('ok',false,'error','RATE_LIMITED'); end if;
 perform private.consume_authoring_rate(v_actor,'start_attempt',60);
 v_deadline:=least(case when v_version.duration_seconds is not null then v_now+make_interval(secs=>v_version.duration_seconds) end,v_version.closes_at,v_assignment.closes_at);
 if v_version.random_question_count is not null then
  select array_agg(id),sum(points) into v_items,v_points from (
    select id,points from private.quiz_version_items where version_id=v_version.id
    order by random() limit v_version.random_question_count
  ) selected;
 end if;
 insert into private.quiz_attempts(user_id,quiz_id,version_id,assignment_id,scope_key,start_request_id,started_at,deadline_at,review_release_at,max_score)
 values(v_actor,p_quiz_id,v_version.id,p_assignment_id,v_scope,p_client_request_id,v_now,v_deadline,case when v_version.review_policy='after_close' then v_version.closes_at end,coalesce(v_points,v_version.total_points)) returning id into v_id;
 insert into private.attempt_start_requests(user_id,request_id,attempt_id,quiz_id) values(v_actor,p_client_request_id,v_id,p_quiz_id);
 with blocks as (select coalesce(group_version_id,id) as block_id,min(position) as first_position from private.quiz_version_items where version_id=v_version.id and (v_items is null or id=any(v_items)) group by coalesce(group_version_id,id)),
 ranked as (select block_id,row_number() over(order by case when v_version.shuffle_questions then random() end,first_position,block_id) as block_order from blocks)
 insert into private.attempt_items(attempt_id,version_item_id,display_order,option_order)
 select v_id,i.id,row_number() over(order by r.block_order,i.position),array(select (o.value->>'id')::uuid from jsonb_array_elements(i.options_snapshot) with ordinality o(value,position) order by case when v_version.shuffle_options or i.type in ('matching','ordering') then random() end,o.position)
 from private.quiz_version_items i join ranked r on r.block_id=coalesce(i.group_version_id,i.id) where i.version_id=v_version.id and (v_items is null or i.id=any(v_items));
 return private.attempt_summary(v_id)||jsonb_build_object('resumable',false);
end; $$;

create or replace function private.quiz_metadata(p_version uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',q.id,'version_id',v.id,'version_no',v.version_no,'title',v.title,'description',v.description,'subject_id',v.subject_id,'subject_name',s.name,'category_id',s.category_id,'difficulty',v.difficulty,'mode',v.mode,'visibility',v.visibility,'duration_seconds',v.duration_seconds,'max_attempts',v.max_attempts,'opens_at',v.opens_at,'closes_at',v.closes_at,'review_policy',v.review_policy,'passing_score',v.passing_score,'question_count',coalesce(v.random_question_count,v.question_count),'total_points',case when v.random_question_count is null then v.total_points end,'published_at',v.published_at,'author_name',p.display_name)
 from public.quiz_versions v join public.quizzes q on q.id=v.quiz_id join public.subjects s on s.id=v.subject_id join public.profiles p on p.id=q.owner_id where v.id=p_version;
$$;

create or replace function public.get_code_submission_stats(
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
      select i.version_item_id, count(*) as shown_count, count(*) filter(where r.is_correct is true) as correct_count
      from entries a
      join private.attempt_items i on i.attempt_id = a.attempt_id
      join private.attempt_answers r on r.attempt_id = i.attempt_id and r.attempt_item_id = i.id
      group by i.version_item_id
    ), versions as (
      select v.version_no, v.submission_count, jsonb_agg(jsonb_build_object(
        'position', i.position,
        'correct_count', coalesce(c.correct_count, 0),
        'correct_percent', round(100.0 * coalesce(c.correct_count, 0) / nullif(c.shown_count,0), 2)
      ) || case when coalesce(c.shown_count,0)<>v.submission_count
                then jsonb_build_object('shown_count',coalesce(c.shown_count,0)) else '{}'::jsonb end
      order by i.position) as questions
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
