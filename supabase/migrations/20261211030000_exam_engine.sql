-- Phase 3: all official time, attempts and grading are decided in PostgreSQL.
create table private.attempt_scopes (
 user_id uuid not null references public.profiles(id), scope_key text not null,
 created_at timestamptz not null default now(), primary key(user_id,scope_key)
);
create table private.quiz_attempts (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id),
 quiz_id uuid not null references public.quizzes(id),version_id uuid not null,
 assignment_id uuid constraint phase3_no_assignment check(assignment_id is null),
 scope_key text not null,start_request_id uuid not null,
 status text not null default 'in_progress' check(status in ('in_progress','submitted','expired')),
 started_at timestamptz not null,deadline_at timestamptz,revoked_at timestamptz,review_release_at timestamptz,
 submitted_at timestamptz,finalized_at timestamptz,revision integer not null default 1 check(revision>0),
 raw_score integer,max_score integer not null check(max_score>0),score_10 numeric(4,2),passed boolean,
 correct_count integer,wrong_count integer,unanswered_count integer,duration_seconds integer,
 created_at timestamptz not null default now(),
 unique(user_id,start_request_id),foreign key(quiz_id,version_id) references public.quiz_versions(quiz_id,id),
 foreign key(user_id,scope_key) references private.attempt_scopes(user_id,scope_key),
 check(deadline_at is null or deadline_at>started_at),
 check(score_10 is null or score_10 between 0 and 10),
 check(status='in_progress' or (finalized_at is not null and raw_score is not null and score_10 is not null and duration_seconds>=0))
);
create unique index attempts_one_active_scope on private.quiz_attempts(user_id,scope_key) where status='in_progress';
create index attempts_user_history on private.quiz_attempts(user_id,started_at desc,id);
create index attempts_quiz_user on private.quiz_attempts(quiz_id,user_id);
create index attempts_version on private.quiz_attempts(version_id);
create index attempts_expiry on private.quiz_attempts(user_id,deadline_at) where status='in_progress';
-- Bind every successful start/resume request, including aliases of an existing attempt.
create table private.attempt_start_requests (
 user_id uuid not null references public.profiles(id),request_id uuid not null,
 attempt_id uuid not null references private.quiz_attempts(id),quiz_id uuid not null references public.quizzes(id),
 created_at timestamptz not null default now(),primary key(user_id,request_id)
);
create index attempt_start_requests_attempt on private.attempt_start_requests(attempt_id);
alter table private.attempt_start_requests enable row level security;
revoke all on private.attempt_start_requests from public,anon,authenticated;
create table private.attempt_items (
 id uuid primary key default gen_random_uuid(),attempt_id uuid not null references private.quiz_attempts(id),
 version_item_id uuid not null references private.quiz_version_items(id),display_order integer not null,
 option_order uuid[] not null default '{}',unique(attempt_id,id),unique(attempt_id,version_item_id),unique(attempt_id,display_order)
);
create table private.attempt_answers (
 attempt_id uuid not null,attempt_item_id uuid not null,response jsonb,flagged boolean not null default false,
 saved_at timestamptz,earned_points integer,is_correct boolean,
 primary key(attempt_id,attempt_item_id),foreign key(attempt_id,attempt_item_id) references private.attempt_items(attempt_id,id)
);
create table private.attempt_events (
 attempt_id uuid not null references private.quiz_attempts(id),event_type text not null check(event_type in ('tab_hidden','fullscreen_exit')),
 count integer not null default 1 check(count between 1 and 1000),last_received_at timestamptz not null,
 primary key(attempt_id,event_type)
);
alter table private.attempt_scopes enable row level security;
revoke all on private.attempt_scopes from public,anon,authenticated;
alter table private.quiz_attempts enable row level security;
revoke all on private.quiz_attempts from public,anon,authenticated;
alter table private.attempt_items enable row level security;
revoke all on private.attempt_items from public,anon,authenticated;
alter table private.attempt_answers enable row level security;
revoke all on private.attempt_answers from public,anon,authenticated;
alter table private.attempt_events enable row level security;
revoke all on private.attempt_events from public,anon,authenticated;

create function private.lock_my_attempt(p_id uuid) returns private.quiz_attempts language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_attempt private.quiz_attempts;
begin
 select * into v_attempt from private.quiz_attempts where id=p_id and user_id=v_actor for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 perform private.require_active();
 return v_attempt;
end; $$;
create function private.attempt_blocked(p_attempt private.quiz_attempts) returns boolean language sql stable security definer set search_path='' as $$
 select p_attempt.revoked_at is not null or not exists(select 1 from public.quizzes where id=p_attempt.quiz_id and moderation_status='visible');
$$;
create function private.validate_attempt_changes(p_id uuid,p_changes jsonb) returns void language plpgsql security definer set search_path='' as $$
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
  elsif v_type='true_false' then
   if (v_response-'value')<>'{}'::jsonb or not(v_response ? 'value') or jsonb_typeof(v_response->'value')<>'boolean' then raise exception 'VALIDATION_ERROR'; end if;
  else
   if (v_response-'text')<>'{}'::jsonb or not(v_response ? 'text') or jsonb_typeof(v_response->'text')<>'string' or char_length(v_response->>'text')>200 or char_length(private.normalize_answer(v_response->>'text'))=0 then raise exception 'VALIDATION_ERROR'; end if;
  end if;
 end loop;
 if (select count(distinct (value->>'attempt_item_id')::uuid) from jsonb_array_elements(p_changes))<>jsonb_array_length(p_changes) then raise exception 'VALIDATION_ERROR'; end if;
exception when invalid_text_representation then raise exception 'VALIDATION_ERROR';
end; $$;
create function private.write_attempt_changes(p_id uuid,p_changes jsonb,p_now timestamptz) returns void language plpgsql security definer set search_path='' as $$
begin
 perform private.validate_attempt_changes(p_id,p_changes);
 insert into private.attempt_answers(attempt_id,attempt_item_id,response,flagged,saved_at)
 select p_id,(c->>'attempt_item_id')::uuid,nullif(c->'response','null'::jsonb),(c->>'flagged')::boolean,p_now from jsonb_array_elements(p_changes)c
 on conflict(attempt_id,attempt_item_id) do update set response=excluded.response,flagged=excluded.flagged,saved_at=excluded.saved_at;
 if jsonb_array_length(p_changes)>0 then update private.quiz_attempts set revision=revision+1 where id=p_id; end if;
end; $$;
-- Only internal code may choose the final status/cutoff. Callers already hold the attempt row lock.
create function private.finalize_attempt(p_id uuid,p_status text,p_cutoff timestamptz) returns void language plpgsql security definer set search_path='' as $$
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
   elsif v_row.type='true_false' then v_correct:=(v_row.response->'value')=(v_row.key_snapshot->'value');
   else v_correct:=exists(select 1 from jsonb_array_elements_text(v_row.key_snapshot->'accepted') x where private.normalize_answer(x,(v_row.key_snapshot->>'case_sensitive')::boolean)=private.normalize_answer(v_row.response->>'text',(v_row.key_snapshot->>'case_sensitive')::boolean));
   end if;
   if v_correct then v_raw:=v_raw+v_row.points;v_right:=v_right+1;else v_wrong:=v_wrong+1;end if;
  end if;
  insert into private.attempt_answers(attempt_id,attempt_item_id,earned_points,is_correct) values(p_id,v_row.item_id,case when v_correct then v_row.points else 0 end,v_correct)
  on conflict(attempt_id,attempt_item_id) do update set earned_points=excluded.earned_points,is_correct=excluded.is_correct;
 end loop;
 v_score:=round(10*v_raw::numeric/v_attempt.max_score,2);
 select passing_score,question_count into v_passing,v_expected from public.quiz_versions where id=v_attempt.version_id;
 if (v_right+v_wrong+v_blank) is distinct from v_expected or v_total_possible<>v_attempt.max_score then raise exception 'EXAM_INTEGRITY_ERROR'; end if;
 v_end:=greatest(v_attempt.started_at,least(p_cutoff,coalesce(v_attempt.deadline_at,p_cutoff),coalesce(v_attempt.revoked_at,p_cutoff)));
 update private.quiz_attempts set status=p_status,raw_score=v_raw,score_10=v_score,passed=v_score>=v_passing,
 correct_count=v_right,wrong_count=v_wrong,unanswered_count=v_blank,
 submitted_at=case when p_status='submitted' then p_cutoff else null end,finalized_at=clock_timestamp(),
 duration_seconds=floor(extract(epoch from (v_end-started_at)))::integer,revision=revision+1 where id=p_id;
end; $$;

create function private.revoke_attempt(p_id uuid,p_now timestamptz) returns void language plpgsql security definer set search_path='' as $$
begin
 update private.quiz_attempts set revoked_at=p_now where id=p_id and revoked_at is null;
 if found then insert into private.audit_logs(actor_id,action,target_type,target_id,metadata) values(auth.uid(),'finalize_revoked_attempt','attempt',p_id,'{"reason":"access_revoked_or_hidden"}'::jsonb); end if;
end; $$;
create function private.attempt_summary(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts;v_version public.quiz_versions;v_visible boolean;v_review boolean;v_result jsonb;
begin
 select * into v_attempt from private.quiz_attempts where id=p_id;
 select * into v_version from public.quiz_versions where id=v_attempt.version_id;
 select moderation_status='visible' into v_visible from public.quizzes where id=v_attempt.quiz_id;
 v_review:=v_attempt.status<>'in_progress' and v_visible and (v_version.review_policy='immediate' or (v_version.review_policy='after_close' and v_attempt.review_release_at<=clock_timestamp()));
 v_result:=jsonb_build_object('attempt_id',v_attempt.id,'quiz_id',v_attempt.quiz_id,'version_no',v_version.version_no,'title',case when v_visible then v_version.title else 'Nội dung không còn được hiển thị' end,
 'status',v_attempt.status,'revision',v_attempt.revision,'started_at',v_attempt.started_at,'deadline_at',v_attempt.deadline_at,'submitted_at',v_attempt.submitted_at,'finalized_at',v_attempt.finalized_at,
 'duration_seconds',v_attempt.duration_seconds,'score_10',v_attempt.score_10,'passed',v_attempt.passed,'review_policy',v_version.review_policy,'review_release_at',v_attempt.review_release_at,'review_available',coalesce(v_review,false),'server_now',clock_timestamp());
 if v_review then v_result:=v_result||jsonb_build_object('correct_count',v_attempt.correct_count,'wrong_count',v_attempt.wrong_count,'unanswered_count',v_attempt.unanswered_count,'raw_score',v_attempt.raw_score,'max_score',v_attempt.max_score); end if;
 return v_result;
end; $$;
create function private.attempt_payload(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts;v_version public.quiz_versions;
begin
 select * into v_attempt from private.quiz_attempts where id=p_id;
 select * into v_version from public.quiz_versions where id=v_attempt.version_id;
 return jsonb_build_object('attempt_id',v_attempt.id,'quiz_id',v_attempt.quiz_id,'title',v_version.title,'version_no',v_version.version_no,'status',v_attempt.status,'revision',v_attempt.revision,'server_now',clock_timestamp(),'deadline_at',v_attempt.deadline_at,'started_at',v_attempt.started_at,
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'type',i.type,'content',i.content_snapshot,'group_id',i.group_version_id,'points',i.points,'options',coalesce((select jsonb_agg(jsonb_build_object('id',o.value->>'id','text',o.value->>'text') order by ord.position) from unnest(a.option_order) with ordinality ord(id,position) join jsonb_array_elements(i.options_snapshot)o(value) on (o.value->>'id')::uuid=ord.id),'[]'::jsonb),'response',r.response,'flagged',coalesce(r.flagged,false)) order by a.display_order)
 from private.attempt_items a join private.quiz_version_items i on i.id=a.version_item_id left join private.attempt_answers r on r.attempt_id=a.attempt_id and r.attempt_item_id=a.id where a.attempt_id=p_id),'[]'::jsonb),
 'groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'title',g.title,'blocks',g.passage_snapshot) order by g.id) from private.quiz_version_groups g where g.version_id=v_attempt.version_id),'[]'::jsonb));
end; $$;

create function public.start_attempt(p_quiz_id uuid,p_client_request_id uuid,p_assignment_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_quiz public.quizzes;v_version public.quiz_versions;v_attempt private.quiz_attempts;v_now timestamptz;v_deadline timestamptz;v_id uuid;v_scope text:='quiz:'||p_quiz_id::text;
begin
 if p_client_request_id is null or p_quiz_id is null then raise exception 'VALIDATION_ERROR'; end if;
 if p_assignment_id is not null then raise exception 'ASSIGNMENT_NOT_SUPPORTED'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('start:'||v_actor::text,0));
 perform private.require_active();
 select a.* into v_attempt from private.attempt_start_requests r join private.quiz_attempts a on a.id=r.attempt_id where r.user_id=v_actor and r.request_id=p_client_request_id for update of a;
 if found then
  if v_attempt.quiz_id<>p_quiz_id then raise exception 'REQUEST_ID_REUSED'; end if;
  v_now:=clock_timestamp();
  if v_attempt.status='in_progress' and v_attempt.deadline_at<=v_now then perform private.finalize_attempt(v_attempt.id,'expired',v_now); end if;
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
 select * into v_version from public.quiz_versions where id=v_quiz.current_version_id;
 if not exists(select 1 from public.profiles where id=v_quiz.owner_id and status='active') then return jsonb_build_object('ok',false,'error','NOT_FOUND'); end if;
 if not exists(select 1 from public.subjects s join public.categories c on c.id=s.category_id where s.id=v_version.subject_id and s.is_active and c.is_active) then return jsonb_build_object('ok',false,'error','INVALID_SUBJECT'); end if;
 v_now:=clock_timestamp();
 if v_version.visibility<>'public' and v_quiz.owner_id<>v_actor and not(v_version.visibility='unlisted' and exists(select 1 from private.quiz_access_grants where quiz_id=p_quiz_id and user_id=v_actor and revoked_at is null and (expires_at is null or expires_at>v_now))) then return jsonb_build_object('ok',false,'error','NOT_FOUND'); end if;
 if v_version.opens_at is not null and v_now<v_version.opens_at then return jsonb_build_object('ok',false,'error','QUIZ_NOT_OPEN'); end if;
 if v_version.closes_at is not null and v_now>=v_version.closes_at then return jsonb_build_object('ok',false,'error','QUIZ_CLOSED'); end if;
 insert into private.attempt_scopes(user_id,scope_key) values(v_actor,v_scope) on conflict do nothing;
 perform 1 from private.attempt_scopes where user_id=v_actor and scope_key=v_scope for update;
 if v_version.max_attempts is not null and (select count(*) from private.quiz_attempts where user_id=v_actor and scope_key=v_scope)>=v_version.max_attempts then return jsonb_build_object('ok',false,'error','ATTEMPT_LIMIT_REACHED'); end if;
 -- Limit successful starts; no polling/realtime timer traffic is needed.
 if exists(select 1 from private.rate_limits where actor_id=v_actor and action='start_attempt' and window_start=date_trunc('hour',clock_timestamp()) and counter>=60) then return jsonb_build_object('ok',false,'error','RATE_LIMITED'); end if;
 perform private.consume_authoring_rate(v_actor,'start_attempt',60);
 v_deadline:=least(case when v_version.duration_seconds is not null then v_now+make_interval(secs=>v_version.duration_seconds) end,v_version.closes_at);
 insert into private.quiz_attempts(user_id,quiz_id,version_id,scope_key,start_request_id,started_at,deadline_at,review_release_at,max_score)
 values(v_actor,p_quiz_id,v_version.id,v_scope,p_client_request_id,v_now,v_deadline,case when v_version.review_policy='after_close' then v_version.closes_at end,v_version.total_points) returning id into v_id;
 insert into private.attempt_start_requests(user_id,request_id,attempt_id,quiz_id) values(v_actor,p_client_request_id,v_id,p_quiz_id);
 with blocks as (select coalesce(group_version_id,id) as block_id,min(position) as first_position from private.quiz_version_items where version_id=v_version.id group by coalesce(group_version_id,id)),
 ranked as (select block_id,row_number() over(order by case when v_version.shuffle_questions then random() end,first_position,block_id) as block_order from blocks)
 insert into private.attempt_items(attempt_id,version_item_id,display_order,option_order)
 select v_id,i.id,row_number() over(order by r.block_order,i.position),array(select (o.value->>'id')::uuid from jsonb_array_elements(i.options_snapshot) with ordinality o(value,position) order by case when v_version.shuffle_options then random() end,o.position)
 from private.quiz_version_items i join ranked r on r.block_id=coalesce(i.group_version_id,i.id) where i.version_id=v_version.id;
 return private.attempt_summary(v_id)||jsonb_build_object('resumable',false);
end; $$;

create function public.get_attempt(p_attempt_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts:=private.lock_my_attempt(p_attempt_id);v_now timestamptz:=clock_timestamp();
begin
 if v_attempt.status='in_progress' then
  if private.attempt_blocked(v_attempt) then
   perform private.revoke_attempt(p_attempt_id,v_now);
   perform private.finalize_attempt(p_attempt_id,'expired',v_now);
  elsif v_attempt.deadline_at is not null and v_now>=v_attempt.deadline_at then perform private.finalize_attempt(p_attempt_id,'expired',v_now);
  else return private.attempt_payload(p_attempt_id); end if;
 end if;
 return private.attempt_summary(p_attempt_id);
end; $$;
create function public.save_attempt_answers(p_attempt_id uuid,p_expected_revision integer,p_changes jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts:=private.lock_my_attempt(p_attempt_id);v_now timestamptz:=clock_timestamp();
begin
 if v_attempt.status<>'in_progress' then return jsonb_build_object('ok',false,'error','ATTEMPT_FINALIZED')||private.attempt_summary(p_attempt_id); end if;
 if private.attempt_blocked(v_attempt) then
  perform private.revoke_attempt(p_attempt_id,v_now);
  perform private.finalize_attempt(p_attempt_id,'expired',v_now);
  return jsonb_build_object('ok',false,'error','ATTEMPT_REVOKED')||private.attempt_summary(p_attempt_id);
 end if;
 if v_attempt.deadline_at is not null and v_now>=v_attempt.deadline_at then
  perform private.finalize_attempt(p_attempt_id,'expired',v_now);
  return jsonb_build_object('ok',false,'error','ATTEMPT_EXPIRED')||private.attempt_summary(p_attempt_id);
 end if;
 if p_expected_revision is distinct from v_attempt.revision then raise exception 'REVISION_CONFLICT'; end if;
 perform private.write_attempt_changes(p_attempt_id,p_changes,v_now);
 return jsonb_build_object('ok',true,'attempt_id',p_attempt_id,'revision',(select revision from private.quiz_attempts where id=p_attempt_id),'accepted_item_ids',(select coalesce(jsonb_agg(value->>'attempt_item_id'),'[]'::jsonb) from jsonb_array_elements(p_changes)),'saved_at',v_now,'server_now',clock_timestamp(),'status','in_progress');
end; $$;
create function public.submit_attempt(p_attempt_id uuid,p_expected_revision integer,p_final_changes jsonb default '[]') returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts:=private.lock_my_attempt(p_attempt_id);v_now timestamptz:=clock_timestamp();
begin
 if v_attempt.status<>'in_progress' then return private.attempt_summary(p_attempt_id); end if;
 if private.attempt_blocked(v_attempt) then
  perform private.revoke_attempt(p_attempt_id,v_now);
  perform private.finalize_attempt(p_attempt_id,'expired',v_now);
  return private.attempt_summary(p_attempt_id)||jsonb_build_object('warning','ATTEMPT_REVOKED');
 end if;
 if v_attempt.deadline_at is not null and v_now>=v_attempt.deadline_at then
  perform private.finalize_attempt(p_attempt_id,'expired',v_now);
  return private.attempt_summary(p_attempt_id)||jsonb_build_object('warning','ATTEMPT_EXPIRED');
 end if;
 if p_expected_revision is distinct from v_attempt.revision then raise exception 'REVISION_CONFLICT'; end if;
 perform private.write_attempt_changes(p_attempt_id,p_final_changes,v_now);
 perform private.finalize_attempt(p_attempt_id,'submitted',v_now);
 return private.attempt_summary(p_attempt_id);
end; $$;
create function public.get_attempt_result(p_attempt_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts:=private.lock_my_attempt(p_attempt_id);v_now timestamptz:=clock_timestamp();v_result jsonb;v_payload jsonb;
begin
 if v_attempt.status='in_progress' then
  if private.attempt_blocked(v_attempt) then
   perform private.revoke_attempt(p_attempt_id,v_now);
   perform private.finalize_attempt(p_attempt_id,'expired',v_now);
  elsif v_attempt.deadline_at is not null and v_now>=v_attempt.deadline_at then perform private.finalize_attempt(p_attempt_id,'expired',v_now); end if;
 end if;
 v_result:=private.attempt_summary(p_attempt_id);
 if not (v_result->>'review_available')::boolean then return v_result; end if;
 v_payload:=private.attempt_payload(p_attempt_id);
 return v_result||jsonb_build_object('groups',v_payload->'groups','items',(
 select coalesce(jsonb_agg(item||jsonb_build_object('answer_key',k.key_snapshot,'explanation',k.explanation_snapshot,'is_correct',r.is_correct,'earned_points',r.earned_points) order by ord),'[]'::jsonb)
 from jsonb_array_elements(v_payload->'items') with ordinality x(item,ord) join private.attempt_items a on a.id=(item->>'id')::uuid and a.attempt_id=p_attempt_id join private.quiz_version_keys k on k.version_item_id=a.version_item_id join private.attempt_answers r on r.attempt_id=p_attempt_id and r.attempt_item_id=a.id));
end; $$;
create function public.finalize_expired_attempts(p_limit integer default 50) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_row record;v_now timestamptz;v_count integer:=0;v_pending integer;
begin
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 for v_row in select * from private.quiz_attempts where user_id=v_actor and status='in_progress' and deadline_at<=clock_timestamp() order by deadline_at,id limit p_limit for update skip locked loop
  v_now:=clock_timestamp();perform private.finalize_attempt(v_row.id,'expired',v_now);v_count:=v_count+1;
 end loop;
 select count(*) into v_pending from private.quiz_attempts where user_id=v_actor and status='in_progress' and deadline_at<=clock_timestamp();
 return jsonb_build_object('finalized',v_count,'pending_finalization',v_pending);
end; $$;
create function public.list_my_attempts(p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_finalized jsonb;
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 v_finalized:=public.finalize_expired_attempts(50);
 return jsonb_build_object('items',coalesce((select jsonb_agg(private.attempt_summary(a.id) order by a.started_at desc,a.id) from (select id,started_at from private.quiz_attempts where user_id=v_actor order by started_at desc,id limit p_limit offset p_offset)a),'[]'::jsonb),'pending_finalization',v_finalized->'pending_finalization');
end; $$;
create function public.log_attempt_event(p_attempt_id uuid,p_event_type text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts:=private.lock_my_attempt(p_attempt_id);v_now timestamptz:=clock_timestamp();
begin
 if p_event_type is null or p_event_type not in ('tab_hidden','fullscreen_exit') then raise exception 'VALIDATION_ERROR'; end if;
 if v_attempt.status<>'in_progress' or private.attempt_blocked(v_attempt) or (v_attempt.deadline_at is not null and v_now>=v_attempt.deadline_at) then return jsonb_build_object('recorded',false); end if;
 insert into private.attempt_events(attempt_id,event_type,count,last_received_at) values(p_attempt_id,p_event_type,1,v_now)
 on conflict(attempt_id,event_type) do update set count=least(1000,private.attempt_events.count+1),last_received_at=excluded.last_received_at where private.attempt_events.last_received_at<=v_now-interval '10 seconds';
 return jsonb_build_object('recorded',found);
end; $$;

-- Metadata never carries questions/keys; an ongoing attempt pins its original version.
create or replace function public.get_quiz_detail(p_quiz_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_quiz public.quizzes;v_version public.quiz_versions;v_attempt private.quiz_attempts;v_active boolean;v_count integer;v_remaining integer;v_reason text;v_now timestamptz:=clock_timestamp();
begin
 select exists(select 1 from public.profiles where id=auth.uid() and status='active') into v_active;
 select * into v_quiz from public.quizzes where id=p_quiz_id and moderation_status='visible';
 if not found then raise exception 'NOT_FOUND'; end if;
 if v_active then
  select * into v_attempt from private.quiz_attempts where user_id=auth.uid() and quiz_id=p_quiz_id and status='in_progress' and revoked_at is null and (deadline_at is null or deadline_at>v_now);
  if found then return private.quiz_metadata(v_attempt.version_id)||jsonb_build_object('allowed',true,'attempt_available',true,'resumable_attempt_id',v_attempt.id,'server_now',v_now); end if;
 end if;
 if v_quiz.lifecycle<>'published' then raise exception 'NOT_FOUND'; end if;
 select * into v_version from public.quiz_versions where id=v_quiz.current_version_id;
 if not exists(select 1 from public.profiles where id=v_quiz.owner_id and status='active') or not exists(select 1 from public.subjects s join public.categories c on c.id=s.category_id where s.id=v_version.subject_id and s.is_active and c.is_active) then raise exception 'NOT_FOUND'; end if;
 if v_version.visibility<>'public' and not(v_active and (v_quiz.owner_id=auth.uid() or (v_version.visibility='unlisted' and exists(select 1 from private.quiz_access_grants where quiz_id=p_quiz_id and user_id=auth.uid() and revoked_at is null and (expires_at is null or expires_at>v_now))))) then raise exception 'NOT_FOUND'; end if;
 select count(*) into v_count from private.quiz_attempts where user_id=auth.uid() and scope_key='quiz:'||p_quiz_id::text;
 v_remaining:=case when v_version.max_attempts is null then null else greatest(0,v_version.max_attempts-v_count) end;
 v_reason:=case when not v_active then 'AUTH_REQUIRED' when v_version.opens_at is not null and v_now<v_version.opens_at then 'QUIZ_NOT_OPEN' when v_version.closes_at is not null and v_now>=v_version.closes_at then 'QUIZ_CLOSED' when v_remaining=0 then 'ATTEMPT_LIMIT_REACHED' else null end;
 return private.quiz_metadata(v_version.id)||jsonb_build_object('allowed',true,'attempt_available',v_reason is null,'start_error',v_reason,'remaining_attempts',case when v_active then v_remaining end,'resumable_attempt_id',null,'server_now',v_now);
end; $$;

revoke all on all functions in schema private from public,anon,authenticated;
revoke all on function public.start_attempt(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.start_attempt(uuid,uuid,uuid) to authenticated;
revoke all on function public.get_attempt(uuid) from public,anon,authenticated;
grant execute on function public.get_attempt(uuid) to authenticated;
revoke all on function public.save_attempt_answers(uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.save_attempt_answers(uuid,integer,jsonb) to authenticated;
revoke all on function public.submit_attempt(uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.submit_attempt(uuid,integer,jsonb) to authenticated;
revoke all on function public.get_attempt_result(uuid) from public,anon,authenticated;
grant execute on function public.get_attempt_result(uuid) to authenticated;
revoke all on function public.finalize_expired_attempts(integer) from public,anon,authenticated;
grant execute on function public.finalize_expired_attempts(integer) to authenticated;
revoke all on function public.list_my_attempts(integer,integer) from public,anon,authenticated;
grant execute on function public.list_my_attempts(integer,integer) to authenticated;
revoke all on function public.log_attempt_event(uuid,text) from public,anon,authenticated;
grant execute on function public.log_attempt_event(uuid,text) to authenticated;
revoke all on function public.get_quiz_detail(uuid) from public,anon,authenticated;
grant execute on function public.get_quiz_detail(uuid) to anon,authenticated;
