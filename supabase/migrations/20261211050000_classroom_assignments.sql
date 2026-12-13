-- Phase 5: private classrooms and pinned assignment contexts; no direct client tables.
create table private.classes (
 id uuid primary key default gen_random_uuid(),teacher_id uuid not null references public.profiles(id),
 name text not null check(char_length(btrim(name)) between 2 and 150),description text not null default '' check(char_length(description)<=1000),
 status text not null default 'active' check(status in ('active','archived')),revision integer not null default 1,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index classes_teacher on private.classes(teacher_id,created_at desc,id);
create table private.class_join_codes (
 class_id uuid primary key references private.classes(id),code_hash text not null unique,expires_at timestamptz,created_at timestamptz not null default now()
);
create table private.class_members (
 class_id uuid not null references private.classes(id),user_id uuid not null references public.profiles(id),
 status text not null default 'active' check(status in ('active','removed')),joined_at timestamptz not null default now(),updated_at timestamptz not null default now(),primary key(class_id,user_id)
);
create index class_members_user on private.class_members(user_id,class_id);
create table private.assignments (
 id uuid primary key default gen_random_uuid(),class_id uuid not null references private.classes(id),quiz_id uuid not null,
 quiz_version_id uuid not null,title text not null check(char_length(btrim(title)) between 2 and 150),
 opens_at timestamptz,closes_at timestamptz not null,status text not null default 'active' check(status in ('active','cancelled')),
 created_at timestamptz not null default now(),cancelled_at timestamptz,
 foreign key(quiz_id,quiz_version_id) references public.quiz_versions(quiz_id,id),unique(id,quiz_id,quiz_version_id),
 check(isfinite(closes_at) and (opens_at is null or (isfinite(opens_at) and opens_at<closes_at)))
);
create index assignments_class on private.assignments(class_id,created_at desc,id);
create table private.assignment_members (
 assignment_id uuid not null references private.assignments(id),user_id uuid not null references public.profiles(id),
 assigned_at timestamptz not null default now(),removed_at timestamptz,primary key(assignment_id,user_id)
);
create index assignment_members_user on private.assignment_members(user_id,assignment_id);
alter table private.quiz_attempts drop constraint phase3_no_assignment;
alter table private.quiz_attempts add constraint attempt_assignment_context foreign key(assignment_id,quiz_id,version_id) references private.assignments(id,quiz_id,quiz_version_id);
alter table private.quiz_attempts add constraint attempt_assigned_user foreign key(assignment_id,user_id) references private.assignment_members(assignment_id,user_id);
alter table private.quiz_attempts add constraint attempt_scope_context check(scope_key=case when assignment_id is null then 'quiz:'||quiz_id::text else 'assignment:'||assignment_id::text end);
create index attempts_assignment on private.quiz_attempts(assignment_id,user_id,started_at,id) where assignment_id is not null;
alter table private.classes enable row level security;
alter table private.class_join_codes enable row level security;
alter table private.class_members enable row level security;
alter table private.assignments enable row level security;
alter table private.assignment_members enable row level security;
revoke all on private.classes,private.class_join_codes,private.class_members,private.assignments,private.assignment_members from public,anon,authenticated;

create function private.require_teacher() returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 if not exists(select 1 from public.profiles where id=v_actor and role='teacher') then raise exception 'FORBIDDEN'; end if;
 return v_actor;
end; $$;
-- The class advisory lock is always taken BEFORE any assignment attempt row lock.
-- Join/roster/add/cancel/start/save use the same key to serialize access revocation.
create function private.lock_class(p_id uuid) returns void language sql security definer set search_path='' as $$
 select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('class:'||p_id::text,0));
$$;
create function private.own_class(p_id uuid,p_active boolean default false) returns private.classes language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_teacher();v_class private.classes;
begin
 perform private.lock_class(p_id);
 select * into v_class from private.classes where id=p_id and teacher_id=v_actor;
 if not found then raise exception 'NOT_FOUND'; end if;
 if p_active and v_class.status<>'active' then raise exception 'CLASS_ARCHIVED'; end if;
 perform private.require_teacher();
 return v_class;
end; $$;
create function private.assignment_access(p_id uuid,p_actor uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.assignments a join private.classes c on c.id=a.class_id join public.profiles t on t.id=c.teacher_id join private.assignment_members m on m.assignment_id=a.id join private.class_members cm on cm.class_id=c.id and cm.user_id=m.user_id join public.profiles p on p.id=m.user_id where a.id=p_id and m.user_id=p_actor and m.removed_at is null and cm.status='active' and p.status='active' and t.role='teacher' and t.status='active');
$$;
create function public.create_class(p_name text,p_description text default '') returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_teacher();v_id uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('classes:'||v_actor::text,0));
 perform private.require_teacher();
 if p_name is null or char_length(btrim(p_name)) not between 2 and 150 or p_description is null or char_length(p_description)>1000 then raise exception 'VALIDATION_ERROR'; end if;
 if (select count(*) from private.classes where teacher_id=v_actor)>=10 then raise exception 'QUOTA_EXCEEDED'; end if;
 insert into private.classes(teacher_id,name,description) values(v_actor,btrim(p_name),btrim(p_description)) returning id into v_id;
 return v_id;
end; $$;
create function public.update_class(p_class_id uuid,p_name text,p_description text,p_expected_revision integer) returns integer language plpgsql security definer set search_path='' as $$
declare v_class private.classes:=private.own_class(p_class_id,true);v_revision integer;
begin
 if p_expected_revision is distinct from v_class.revision then raise exception 'REVISION_CONFLICT'; end if;
 if p_name is null or char_length(btrim(p_name)) not between 2 and 150 or p_description is null or char_length(p_description)>1000 then raise exception 'VALIDATION_ERROR'; end if;
 update private.classes set name=btrim(p_name),description=btrim(p_description),revision=revision+1,updated_at=clock_timestamp() where id=p_class_id returning revision into v_revision;
 return v_revision;
end; $$;
create function public.archive_class(p_class_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform private.own_class(p_class_id);
 update private.classes set status='archived',revision=revision+1,updated_at=clock_timestamp() where id=p_class_id and status='active';
 delete from private.class_join_codes where class_id=p_class_id;
end; $$;
create function public.rotate_class_code(p_class_id uuid,p_expires_at timestamptz default null) returns text language plpgsql security definer set search_path='' as $$
declare v_code text;v_try integer;v_actor uuid:=private.require_teacher();
begin
 perform private.own_class(p_class_id,true);
 if p_expires_at is not null and (not isfinite(p_expires_at) or p_expires_at<=clock_timestamp()) then raise exception 'VALIDATION_ERROR'; end if;
 perform private.consume_authoring_rate(v_actor,'rotate_class_code',30);
 for v_try in 1..5 loop
  v_code:=translate(replace(gen_random_uuid()::text,'-',''),'0123456789abcdef','ABCDEFGHIJKLMNOP');
  begin
   insert into private.class_join_codes(class_id,code_hash,expires_at) values(p_class_id,encode(sha256(convert_to(v_code,'UTF8')),'hex'),p_expires_at)
   on conflict(class_id) do update set code_hash=excluded.code_hash,expires_at=excluded.expires_at,created_at=clock_timestamp();
   return v_code;
  exception when unique_violation then null;
  end;
 end loop;
 raise exception 'CODE_GENERATION_FAILED';
end; $$;
create function public.join_class(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_id uuid;v_now timestamptz;v_input text:=upper(btrim(coalesce(p_code,'')));v_status text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('join-class:'||v_actor::text,0));
 v_now:=clock_timestamp();
 delete from private.rate_limits where actor_id=v_actor and action='join_class' and window_start<date_trunc('hour',v_now);
 if exists(select 1 from private.rate_limits where actor_id=v_actor and action='join_class' and window_start=date_trunc('hour',v_now) and counter>=30) then return jsonb_build_object('ok',false,'error','RATE_LIMITED'); end if;
 insert into private.rate_limits(actor_id,action,window_start,counter) values(v_actor,'join_class',date_trunc('hour',v_now),1) on conflict(actor_id,action,window_start) do update set counter=private.rate_limits.counter+1;
 if char_length(v_input) not between 10 and 100 then return jsonb_build_object('ok',false,'error','INVALID_OR_EXPIRED_CODE'); end if;
 select class_id into v_id from private.class_join_codes where code_hash=encode(sha256(convert_to(v_input,'UTF8')),'hex');
 if v_id is null then return jsonb_build_object('ok',false,'error','INVALID_OR_EXPIRED_CODE'); end if;
 perform private.lock_class(v_id);
 if not exists(select 1 from private.class_join_codes j join private.classes c on c.id=j.class_id join public.profiles p on p.id=c.teacher_id where c.id=v_id and c.status='active' and p.status='active' and p.role='teacher' and c.teacher_id<>v_actor and j.code_hash=encode(sha256(convert_to(v_input,'UTF8')),'hex') and (j.expires_at is null or j.expires_at>clock_timestamp())) then return jsonb_build_object('ok',false,'error','INVALID_OR_EXPIRED_CODE'); end if;
 perform private.require_active();
 select status into v_status from private.class_members where class_id=v_id and user_id=v_actor;
 if v_status='removed' then return jsonb_build_object('ok',false,'error','CLASS_MEMBER_REMOVED'); end if;
 if v_status='active' then return jsonb_build_object('ok',true,'class_id',v_id); end if;
 if (select count(*) from private.class_members where class_id=v_id)>=50 then return jsonb_build_object('ok',false,'error','QUOTA_EXCEEDED'); end if;
 insert into private.class_members(class_id,user_id) values(v_id,v_actor);
 return jsonb_build_object('ok',true,'class_id',v_id);
end; $$;
create function public.set_class_member_status(p_class_id uuid,p_user_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare v_now timestamptz;v_row record;
begin
 perform private.own_class(p_class_id,true);
 if p_status is null or p_status not in ('active','removed') then raise exception 'VALIDATION_ERROR'; end if;
 if not exists(select 1 from private.class_members where class_id=p_class_id and user_id=p_user_id) then raise exception 'NOT_FOUND'; end if;
 update private.class_members set status=p_status,updated_at=clock_timestamp() where class_id=p_class_id and user_id=p_user_id and status<>p_status;
 if not found then return; end if;
 v_now:=clock_timestamp();
 if p_status='removed' then
  update private.assignment_members m set removed_at=v_now from private.assignments a where a.id=m.assignment_id and a.class_id=p_class_id and m.user_id=p_user_id and m.removed_at is null;
  for v_row in select qa.id from private.quiz_attempts qa join private.assignments a on a.id=qa.assignment_id where a.class_id=p_class_id and qa.user_id=p_user_id and qa.status='in_progress' order by qa.id for update of qa loop
   perform private.revoke_attempt(v_row.id,v_now);perform private.finalize_attempt(v_row.id,'expired',v_now);
  end loop;
 end if;
 insert into private.audit_logs(actor_id,action,target_type,target_id,metadata) values(auth.uid(),'set_class_member_status','class',p_class_id,jsonb_build_object('user_id',p_user_id,'status',p_status));
end; $$;
create function public.list_my_classes(p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 return coalesce((select jsonb_agg(x order by x.created_at desc,x.id) from (select c.id,c.name,c.description,c.status,c.created_at,(c.teacher_id=v_actor and p.role='teacher') as is_teacher,p.display_name as teacher_name from private.classes c join public.profiles p on p.id=c.teacher_id where p.status='active' and p.role='teacher' and (c.teacher_id=v_actor or exists(select 1 from private.class_members where class_id=c.id and user_id=v_actor and status='active')) order by c.created_at desc,c.id limit p_limit offset p_offset)x),'[]'::jsonb);
end; $$;
create function public.get_class_detail(p_class_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_class private.classes;v_teacher boolean;
begin
 perform private.lock_class(p_class_id);
 select c.* into v_class from private.classes c join public.profiles p on p.id=c.teacher_id where c.id=p_class_id and p.status='active' and p.role='teacher';
 if not found then raise exception 'NOT_FOUND'; end if;
 v_teacher:=v_class.teacher_id=v_actor;
 if not v_teacher and not exists(select 1 from private.class_members where class_id=p_class_id and user_id=v_actor and status='active') then raise exception 'NOT_FOUND'; end if;
 return jsonb_build_object('id',v_class.id,'name',v_class.name,'description',v_class.description,'status',v_class.status,'revision',v_class.revision,'is_teacher',v_teacher,
 'roster',case when v_teacher then (select coalesce(jsonb_agg(jsonb_build_object('user_id',m.user_id,'display_name',p.display_name,'status',m.status,'joined_at',m.joined_at,'account_status',p.status) order by m.joined_at,m.user_id),'[]'::jsonb) from private.class_members m join public.profiles p on p.id=m.user_id where m.class_id=p_class_id) else '[]'::jsonb end);
end; $$;
create function private.validate_assignment_members(p_class uuid,p_ids uuid[]) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_ids is null or cardinality(p_ids) not between 1 and 50 or cardinality(p_ids)<>(select count(distinct x) from unnest(p_ids)x) or exists(select 1 from unnest(p_ids) u(id) where not exists(select 1 from private.class_members m join public.profiles p on p.id=m.user_id where m.class_id=p_class and m.user_id=u.id and m.status='active' and p.status='active')) then raise exception 'INVALID_CLASS_MEMBERS'; end if;
end; $$;
create function public.create_assignment(p_class_id uuid,p_version_id uuid,p_title text,p_opens_at timestamptz,p_closes_at timestamptz,p_member_ids uuid[] default null) returns uuid language plpgsql security definer set search_path='' as $$
declare v_class private.classes:=private.own_class(p_class_id,true);v_version public.quiz_versions;v_members uuid[];v_id uuid;
begin
 select v.* into v_version from public.quiz_versions v join public.quizzes q on q.id=v.quiz_id where v.id=p_version_id and q.owner_id=v_class.teacher_id and q.lifecycle='published' and q.moderation_status='visible';
 if not found then raise exception 'NOT_FOUND'; end if;
 perform private.assert_subject(v_version.subject_id);
 if p_title is null or char_length(btrim(p_title)) not between 2 and 150 or p_closes_at is null or not isfinite(p_closes_at) or p_closes_at<=clock_timestamp() or (p_opens_at is not null and (not isfinite(p_opens_at) or p_opens_at>=p_closes_at)) or least(p_closes_at,v_version.closes_at)<=greatest(clock_timestamp(),p_opens_at,v_version.opens_at) then raise exception 'VALIDATION_ERROR'; end if;
 if (select count(*) from private.assignments where class_id=p_class_id)>=100 then raise exception 'QUOTA_EXCEEDED'; end if;
 if p_member_ids is null then select array_agg(m.user_id order by m.user_id) into v_members from private.class_members m join public.profiles p on p.id=m.user_id where m.class_id=p_class_id and m.status='active' and p.status='active';else v_members:=p_member_ids;end if;
 perform private.validate_assignment_members(p_class_id,v_members);
 insert into private.assignments(class_id,quiz_id,quiz_version_id,title,opens_at,closes_at) values(p_class_id,v_version.quiz_id,p_version_id,btrim(p_title),p_opens_at,p_closes_at) returning id into v_id;
 insert into private.assignment_members(assignment_id,user_id) select v_id,id from unnest(v_members)u(id);
 return v_id;
end; $$;
create function public.add_assignment_members(p_assignment_id uuid,p_member_ids uuid[]) returns void language plpgsql security definer set search_path='' as $$
declare v_assignment private.assignments;
begin
 select * into v_assignment from private.assignments where id=p_assignment_id;
 if not found then raise exception 'NOT_FOUND'; end if;
 perform private.own_class(v_assignment.class_id,true);
 select * into v_assignment from private.assignments where id=p_assignment_id;
 if v_assignment.status<>'active' or v_assignment.closes_at<=clock_timestamp() then raise exception 'ASSIGNMENT_CLOSED'; end if;
 perform private.validate_assignment_members(v_assignment.class_id,p_member_ids);
 insert into private.assignment_members(assignment_id,user_id) select p_assignment_id,id from unnest(p_member_ids)u(id) on conflict(assignment_id,user_id) do update set removed_at=null,assigned_at=clock_timestamp() where private.assignment_members.removed_at is not null;
 insert into private.audit_logs(actor_id,action,target_type,target_id,metadata) values(auth.uid(),'add_assignment_members','assignment',p_assignment_id,jsonb_build_object('count',cardinality(p_member_ids)));
end; $$;
create function public.cancel_assignment(p_assignment_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_assignment private.assignments;
begin
 select * into v_assignment from private.assignments where id=p_assignment_id;
 if not found then raise exception 'NOT_FOUND'; end if;
 perform private.own_class(v_assignment.class_id);
 update private.assignments set status='cancelled',cancelled_at=clock_timestamp() where id=p_assignment_id and status='active';
 -- Cancellation stops new starts. Existing authorized attempts may finish to their pinned deadline.
end; $$;

create or replace function private.attempt_blocked(p_attempt private.quiz_attempts) returns boolean language sql stable security definer set search_path='' as $$
 select p_attempt.revoked_at is not null or not exists(select 1 from public.quizzes where id=p_attempt.quiz_id and moderation_status='visible') or (p_attempt.assignment_id is not null and not private.assignment_access(p_attempt.assignment_id,p_attempt.user_id));
$$;
create or replace function private.lock_my_attempt(p_id uuid) returns private.quiz_attempts language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_attempt private.quiz_attempts;v_class uuid;
begin
 select a.class_id into v_class from private.quiz_attempts qa join private.assignments a on a.id=qa.assignment_id where qa.id=p_id and qa.user_id=v_actor;
 if v_class is not null then perform private.lock_class(v_class); end if;
 perform private.require_active();
 select * into v_attempt from private.quiz_attempts where id=p_id and user_id=v_actor for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 return v_attempt;
end; $$;

create function private.base_attempt_summary(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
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
create or replace function private.attempt_summary(p_id uuid) returns jsonb language sql security definer set search_path='' as $$
 select private.base_attempt_summary(p_id)||jsonb_build_object('assignment_id',qa.assignment_id,'class_id',a.class_id) from private.quiz_attempts qa left join private.assignments a on a.id=qa.assignment_id where qa.id=p_id;
$$;

create function private.base_attempt_payload(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt private.quiz_attempts;v_version public.quiz_versions;
begin
 select * into v_attempt from private.quiz_attempts where id=p_id;
 select * into v_version from public.quiz_versions where id=v_attempt.version_id;
 return jsonb_build_object('attempt_id',v_attempt.id,'quiz_id',v_attempt.quiz_id,'title',v_version.title,'version_no',v_version.version_no,'status',v_attempt.status,'revision',v_attempt.revision,'server_now',clock_timestamp(),'deadline_at',v_attempt.deadline_at,'started_at',v_attempt.started_at,
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'type',i.type,'content',i.content_snapshot,'group_id',i.group_version_id,'points',i.points,'options',coalesce((select jsonb_agg(jsonb_build_object('id',o.value->>'id','text',o.value->>'text') order by ord.position) from unnest(a.option_order) with ordinality ord(id,position) join jsonb_array_elements(i.options_snapshot)o(value) on (o.value->>'id')::uuid=ord.id),'[]'::jsonb),'response',r.response,'flagged',coalesce(r.flagged,false)) order by a.display_order)
 from private.attempt_items a join private.quiz_version_items i on i.id=a.version_item_id left join private.attempt_answers r on r.attempt_id=a.attempt_id and r.attempt_item_id=a.id where a.attempt_id=p_id),'[]'::jsonb),
 'groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'title',g.title,'blocks',g.passage_snapshot) order by g.id) from private.quiz_version_groups g where g.version_id=v_attempt.version_id),'[]'::jsonb));
end; $$;
create or replace function private.attempt_payload(p_id uuid) returns jsonb language sql security definer set search_path='' as $$
 select private.base_attempt_payload(p_id)||jsonb_build_object('assignment_id',qa.assignment_id,'class_id',a.class_id) from private.quiz_attempts qa left join private.assignments a on a.id=qa.assignment_id where qa.id=p_id;
$$;

create or replace function public.start_attempt(p_quiz_id uuid,p_client_request_id uuid,p_assignment_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_quiz public.quizzes;v_version public.quiz_versions;v_attempt private.quiz_attempts;v_now timestamptz;v_deadline timestamptz;v_id uuid;v_scope text:=case when p_assignment_id is null then 'quiz:'||p_quiz_id::text else 'assignment:'||p_assignment_id::text end;v_assignment private.assignments;v_class private.classes;
begin
 if p_client_request_id is null or p_quiz_id is null then raise exception 'VALIDATION_ERROR'; end if;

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
 insert into private.quiz_attempts(user_id,quiz_id,version_id,assignment_id,scope_key,start_request_id,started_at,deadline_at,review_release_at,max_score)
 values(v_actor,p_quiz_id,v_version.id,p_assignment_id,v_scope,p_client_request_id,v_now,v_deadline,case when v_version.review_policy='after_close' then v_version.closes_at end,v_version.total_points) returning id into v_id;
 insert into private.attempt_start_requests(user_id,request_id,attempt_id,quiz_id) values(v_actor,p_client_request_id,v_id,p_quiz_id);
 with blocks as (select coalesce(group_version_id,id) as block_id,min(position) as first_position from private.quiz_version_items where version_id=v_version.id group by coalesce(group_version_id,id)),
 ranked as (select block_id,row_number() over(order by case when v_version.shuffle_questions then random() end,first_position,block_id) as block_order from blocks)
 insert into private.attempt_items(attempt_id,version_item_id,display_order,option_order)
 select v_id,i.id,row_number() over(order by r.block_order,i.position),array(select (o.value->>'id')::uuid from jsonb_array_elements(i.options_snapshot) with ordinality o(value,position) order by case when v_version.shuffle_options then random() end,o.position)
 from private.quiz_version_items i join ranked r on r.block_id=coalesce(i.group_version_id,i.id) where i.version_id=v_version.id;
 return private.attempt_summary(v_id)||jsonb_build_object('resumable',false);
end; $$;

create or replace function public.get_quiz_detail(p_quiz_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_quiz public.quizzes;v_version public.quiz_versions;v_attempt private.quiz_attempts;v_active boolean;v_count integer;v_remaining integer;v_reason text;v_now timestamptz:=clock_timestamp();
begin
 select exists(select 1 from public.profiles where id=auth.uid() and status='active') into v_active;
 select * into v_quiz from public.quizzes where id=p_quiz_id and moderation_status='visible';
 if not found then raise exception 'NOT_FOUND'; end if;
 if v_active then
  select * into v_attempt from private.quiz_attempts where user_id=auth.uid() and quiz_id=p_quiz_id and assignment_id is null and status='in_progress' and revoked_at is null and (deadline_at is null or deadline_at>v_now);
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
create function public.get_assignment_detail(p_assignment_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_a private.assignments;v_c private.classes;v_v public.quiz_versions;v_teacher boolean;v_active private.quiz_attempts;v_count integer;v_reason text;v_now timestamptz;
begin
 select * into v_a from private.assignments where id=p_assignment_id;
 if not found then raise exception 'NOT_FOUND'; end if;
 perform private.lock_class(v_a.class_id);perform private.require_active();
 select * into v_a from private.assignments where id=p_assignment_id;
 select * into v_c from private.classes where id=v_a.class_id;
 v_teacher:=v_c.teacher_id=v_actor and exists(select 1 from public.profiles where id=v_actor and role='teacher');
 if not v_teacher and not private.assignment_access(p_assignment_id,v_actor) then raise exception 'NOT_FOUND'; end if;
 select * into v_v from public.quiz_versions where id=v_a.quiz_version_id;
 if not exists(select 1 from public.quizzes where id=v_a.quiz_id and moderation_status='visible') then raise exception 'NOT_FOUND'; end if;
 v_now:=clock_timestamp();
 select * into v_active from private.quiz_attempts where assignment_id=p_assignment_id and user_id=v_actor and status='in_progress' and revoked_at is null and (deadline_at is null or deadline_at>v_now);
 select count(*) into v_count from private.quiz_attempts where assignment_id=p_assignment_id and user_id=v_actor;
 v_reason:=case when v_teacher then 'FORBIDDEN' when v_active.id is not null then null when v_a.status<>'active' or v_c.status<>'active' then 'ASSIGNMENT_CLOSED' when greatest(v_a.opens_at,v_v.opens_at)>v_now then 'QUIZ_NOT_OPEN' when least(v_a.closes_at,v_v.closes_at)<=v_now then 'ASSIGNMENT_CLOSED' when not exists(select 1 from public.quizzes where id=v_a.quiz_id and lifecycle='published') then 'QUIZ_NOT_PUBLISHED' when not exists(select 1 from public.subjects s join public.categories c on c.id=s.category_id where s.id=v_v.subject_id and s.is_active and c.is_active) then 'INVALID_SUBJECT' when v_v.max_attempts is not null and v_count>=v_v.max_attempts then 'ATTEMPT_LIMIT_REACHED' else null end;
 return private.quiz_metadata(v_v.id)||jsonb_build_object('assignment_id',v_a.id,'class_id',v_c.id,'class_name',v_c.name,'class_status',v_c.status,'assignment_title',v_a.title,'assignment_status',v_a.status,'assignment_opens_at',v_a.opens_at,'assignment_closes_at',v_a.closes_at,'is_teacher',v_teacher,'attempt_available',v_reason is null,'start_error',v_reason,'resumable_attempt_id',v_active.id,'remaining_attempts',case when v_v.max_attempts is null then null else greatest(0,v_v.max_attempts-v_count) end);
end; $$;
create function public.list_class_assignments(p_class_id uuid,p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_detail jsonb:=public.get_class_detail(p_class_id);
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 return coalesce((select jsonb_agg(x order by x.created_at desc,x.id) from (select a.id,a.title,a.status,a.opens_at,a.closes_at,a.created_at,v.version_no,v.title as quiz_title,case when (v_detail->>'is_teacher')::boolean then (select jsonb_build_object('assigned_count',count(*),'completed_count',count(b.score_10),'average_score',round(avg(b.score_10),2)) from private.assignment_members m join private.class_members cm on cm.class_id=a.class_id and cm.user_id=m.user_id left join lateral(select qa.score_10 from private.quiz_attempts qa where qa.assignment_id=a.id and qa.user_id=m.user_id and qa.status<>'in_progress' order by qa.score_10 desc,qa.id limit 1)b on true where m.assignment_id=a.id and m.removed_at is null and cm.status='active') else null end as summary from private.assignments a join public.quiz_versions v on v.id=a.quiz_version_id join public.quizzes q on q.id=a.quiz_id where a.class_id=p_class_id and q.moderation_status='visible' and ((v_detail->>'is_teacher')::boolean or private.assignment_access(a.id,v_actor)) order by a.created_at desc,a.id limit p_limit offset p_offset)x),'[]'::jsonb);
end; $$;
create function private.finalize_assignment(p_id uuid) returns integer language plpgsql security definer set search_path='' as $$
declare v_row private.quiz_attempts;v_now timestamptz;v_pending integer;
begin
 -- Caller already owns the class advisory lock; cap one read to 50 attempts.
 for v_row in select * from private.quiz_attempts qa where assignment_id=p_id and status='in_progress' and (deadline_at<=clock_timestamp() or private.attempt_blocked(qa)) order by deadline_at,id limit 50 for update skip locked loop
  v_now:=clock_timestamp();
  if private.attempt_blocked(v_row) then perform private.revoke_attempt(v_row.id,v_now); end if;
  perform private.finalize_attempt(v_row.id,'expired',v_now);
 end loop;
 select count(*) into v_pending from private.quiz_attempts qa where assignment_id=p_id and status='in_progress' and (deadline_at<=clock_timestamp() or private.attempt_blocked(qa));
 return v_pending;
end; $$;
create function private.assignment_grade_rows(p_id uuid) returns table(user_id uuid,display_name text,membership_active boolean,status text,attempt_count bigint,best_score numeric,passed boolean,duration_seconds integer,finished_at timestamptz,attempts jsonb) language sql stable security definer set search_path='' as $$
 select m.user_id,p.display_name,(m.removed_at is null and cm.status='active'),
 case when b.id is not null then 'completed' when coalesce(n.pending,0)>0 then 'pending_finalization' when coalesce(n.active,0)>0 then 'in_progress' else 'not_started' end,
 coalesce(n.count,0),b.score_10,b.passed,b.duration_seconds,coalesce(b.submitted_at,b.deadline_at,b.finalized_at),coalesce(h.items,'[]'::jsonb)
 from private.assignment_members m join private.assignments a on a.id=m.assignment_id join private.class_members cm on cm.class_id=a.class_id and cm.user_id=m.user_id join public.profiles p on p.id=m.user_id
 left join lateral (select qa.* from private.quiz_attempts qa where qa.assignment_id=p_id and qa.user_id=m.user_id and qa.status<>'in_progress' order by qa.score_10 desc,coalesce(qa.submitted_at,qa.deadline_at,qa.finalized_at),qa.id limit 1)b on true
 left join lateral (select count(*) as count,count(*) filter(where qa.status='in_progress') as active,count(*) filter(where qa.status='in_progress' and qa.deadline_at<=clock_timestamp()) as pending from private.quiz_attempts qa where qa.assignment_id=p_id and qa.user_id=m.user_id)n on true
 left join lateral (select jsonb_agg(jsonb_build_object('attempt_id',q.id,'status',q.status,'score_10',q.score_10,'started_at',q.started_at,'finished_at',coalesce(q.submitted_at,q.deadline_at,q.finalized_at),'duration_seconds',q.duration_seconds) order by q.started_at desc,q.id) as items from (select * from private.quiz_attempts where assignment_id=p_id and private.quiz_attempts.user_id=m.user_id order by started_at desc,id limit 20)q)h on true
 where m.assignment_id=p_id;
$$;
create function public.get_assignment_results(p_assignment_id uuid,p_offset integer default 0,p_limit integer default 24,p_status text default null,p_search text default '',p_include_removed boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_a private.assignments;v_pending integer;v_result jsonb;
begin
 select * into v_a from private.assignments where id=p_assignment_id;
 if not found then raise exception 'NOT_FOUND'; end if;
 perform private.own_class(v_a.class_id);
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 or p_search is null or char_length(p_search)>100 or p_include_removed is null or (p_status is not null and p_status not in ('not_started','in_progress','pending_finalization','completed')) then raise exception 'VALIDATION_ERROR'; end if;
 v_pending:=private.finalize_assignment(p_assignment_id);
 select jsonb_build_object('assigned_count',count(*),'completed_count',count(*) filter(where best_score is not null),'not_started_count',count(*) filter(where status='not_started'),'in_progress_count',count(*) filter(where status='in_progress'),'pending_count',count(*) filter(where status='pending_finalization'),'average_score',round(avg(best_score),2),'completion_rate',round(100.0*count(*) filter(where best_score is not null)/nullif(count(*),0),2),'passing_rate',round(100.0*count(*) filter(where passed)/nullif(count(*) filter(where best_score is not null),0),2)) into v_result from private.assignment_grade_rows(p_assignment_id) where membership_active;
 return v_result||jsonb_build_object('assignment_id',p_assignment_id,'title',v_a.title,'pending_finalization',v_pending,
 'distribution',(select jsonb_build_array(count(*) filter(where best_score>=0 and best_score<2),count(*) filter(where best_score>=2 and best_score<4),count(*) filter(where best_score>=4 and best_score<6),count(*) filter(where best_score>=6 and best_score<8),count(*) filter(where best_score>=8 and best_score<=10)) from private.assignment_grade_rows(p_assignment_id) where membership_active),
 'filtered_count',(select count(*) from private.assignment_grade_rows(p_assignment_id) where (p_include_removed or membership_active) and (p_status is null or status=p_status) and position(lower(p_search) in lower(display_name))>0),
 'items',coalesce((select jsonb_agg(x order by x.display_name,x.user_id) from (select * from private.assignment_grade_rows(p_assignment_id) where (p_include_removed or membership_active) and (p_status is null or status=p_status) and position(lower(p_search) in lower(display_name))>0 order by display_name,user_id limit p_limit offset p_offset)x),'[]'::jsonb));
end; $$;

create function private.free_leaderboard(p_quiz_id uuid,p_offset integer default 0,p_limit integer default 24,p_assignment_id uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_version public.quiz_versions;
begin
 if p_assignment_id is not null then raise exception 'ASSIGNMENT_NOT_SUPPORTED'; end if;
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 if not private.readable_quiz(p_quiz_id,auth.uid()) then raise exception 'NOT_FOUND'; end if;
 select v.* into v_version from public.quizzes q join public.quiz_versions v on v.id=q.current_version_id where q.id=p_quiz_id;
 if not v_version.leaderboard_enabled then return jsonb_build_object('available',false,'reason','LEADERBOARD_DISABLED','items','[]'::jsonb); end if;
 if (v_version.mode='exam' and (v_version.closes_at is null or v_version.closes_at>clock_timestamp())) or (v_version.review_policy='after_close' and v_version.closes_at>clock_timestamp()) then return jsonb_build_object('available',false,'reason','LEADERBOARD_NOT_RELEASED','items','[]'::jsonb); end if;
 return jsonb_build_object('available',true,'version_no',v_version.version_no,'items',coalesce((
 select jsonb_agg(jsonb_build_object('rank',rank,'display_name',display_name,'score_10',score_10,'duration_seconds',duration_seconds,'finished_at',finished_at) order by rank) from (
  select row_number() over(order by score_10 desc,duration_seconds,finished_at,id) as rank,display_name,score_10,duration_seconds,finished_at from (
   select distinct on(a.user_id) a.id,p.display_name,a.score_10,a.duration_seconds,coalesce(a.submitted_at,a.deadline_at,a.finalized_at) as finished_at from private.quiz_attempts a join public.profiles p on p.id=a.user_id where a.version_id=v_version.id and a.assignment_id is null and a.status<>'in_progress' and p.leaderboard_opt_in and p.status='active' order by a.user_id,a.score_10 desc,a.duration_seconds,coalesce(a.submitted_at,a.deadline_at,a.finalized_at),a.id
  )best order by rank limit p_limit offset p_offset
 )ranked),'[]'::jsonb));
end; $$;
create or replace function public.get_leaderboard(p_quiz_id uuid,p_offset integer default 0,p_limit integer default 24,p_assignment_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid;v_a private.assignments;v_c private.classes;v_v public.quiz_versions;
begin
 if p_assignment_id is null then return private.free_leaderboard(p_quiz_id,p_offset,p_limit,null); end if;
 v_actor:=private.require_active();
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 select * into v_a from private.assignments where id=p_assignment_id and quiz_id=p_quiz_id;
 if not found then raise exception 'NOT_FOUND'; end if;
 perform private.lock_class(v_a.class_id);perform private.require_active();
 select * into v_c from private.classes where id=v_a.class_id;
 if not (v_c.teacher_id=v_actor and exists(select 1 from public.profiles where id=v_actor and role='teacher')) and not private.assignment_access(p_assignment_id,v_actor) then raise exception 'NOT_FOUND'; end if;
 if not exists(select 1 from public.quizzes where id=p_quiz_id and moderation_status='visible') then raise exception 'NOT_FOUND'; end if;
 select * into v_v from public.quiz_versions where id=v_a.quiz_version_id;
 if not v_v.leaderboard_enabled then return jsonb_build_object('available',false,'reason','LEADERBOARD_DISABLED','items','[]'::jsonb); end if;
 if (v_v.mode='exam' and (v_v.closes_at is null or v_v.closes_at>clock_timestamp())) or (v_v.review_policy='after_close' and v_v.closes_at>clock_timestamp()) then return jsonb_build_object('available',false,'reason','LEADERBOARD_NOT_RELEASED','items','[]'::jsonb); end if;
 return jsonb_build_object('available',true,'version_no',v_v.version_no,'items',coalesce((select jsonb_agg(jsonb_build_object('rank',r.rank,'display_name',r.display_name,'score_10',r.score_10,'duration_seconds',r.duration_seconds,'finished_at',r.finished_at) order by rank) from (
 select row_number() over(order by score_10 desc,duration_seconds,finished_at,id) as rank,display_name,score_10,duration_seconds,finished_at from (
 select distinct on(qa.user_id) qa.id,p.display_name,qa.score_10,qa.duration_seconds,coalesce(qa.submitted_at,qa.deadline_at,qa.finalized_at) as finished_at from private.quiz_attempts qa join public.profiles p on p.id=qa.user_id where qa.assignment_id=p_assignment_id and qa.status<>'in_progress' and p.leaderboard_opt_in and p.status='active' and private.assignment_access(p_assignment_id,qa.user_id) order by qa.user_id,qa.score_10 desc,qa.duration_seconds,coalesce(qa.submitted_at,qa.deadline_at,qa.finalized_at),qa.id
 )b order by rank limit p_limit offset p_offset)r),'[]'::jsonb));
end; $$;
-- Public/anonymous free leaderboard remains supported; authenticate only for assignment context.
revoke all on all functions in schema private from public,anon,authenticated;

revoke all on function public.create_class(text,text) from public,anon,authenticated;
grant execute on function public.create_class(text,text) to authenticated;

revoke all on function public.update_class(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.update_class(uuid,text,text,integer) to authenticated;

revoke all on function public.archive_class(uuid) from public,anon,authenticated;
grant execute on function public.archive_class(uuid) to authenticated;

revoke all on function public.rotate_class_code(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.rotate_class_code(uuid,timestamptz) to authenticated;

revoke all on function public.join_class(text) from public,anon,authenticated;
grant execute on function public.join_class(text) to authenticated;

revoke all on function public.set_class_member_status(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.set_class_member_status(uuid,uuid,text) to authenticated;

revoke all on function public.list_my_classes(integer,integer) from public,anon,authenticated;
grant execute on function public.list_my_classes(integer,integer) to authenticated;

revoke all on function public.get_class_detail(uuid) from public,anon,authenticated;
grant execute on function public.get_class_detail(uuid) to authenticated;

revoke all on function public.create_assignment(uuid,uuid,text,timestamptz,timestamptz,uuid[]) from public,anon,authenticated;
grant execute on function public.create_assignment(uuid,uuid,text,timestamptz,timestamptz,uuid[]) to authenticated;

revoke all on function public.add_assignment_members(uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.add_assignment_members(uuid,uuid[]) to authenticated;

revoke all on function public.cancel_assignment(uuid) from public,anon,authenticated;
grant execute on function public.cancel_assignment(uuid) to authenticated;

revoke all on function public.get_assignment_detail(uuid) from public,anon,authenticated;
grant execute on function public.get_assignment_detail(uuid) to authenticated;

revoke all on function public.list_class_assignments(uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.list_class_assignments(uuid,integer,integer) to authenticated;

revoke all on function public.get_assignment_results(uuid,integer,integer,text,text,boolean) from public,anon,authenticated;
grant execute on function public.get_assignment_results(uuid,integer,integer,text,text,boolean) to authenticated;
create function public.get_assignment_attempts(p_assignment_id uuid,p_user_id uuid default null,p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_a private.assignments;v_c private.classes;v_user uuid:=coalesce(p_user_id,v_actor);v_teacher boolean;
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 select * into v_a from private.assignments where id=p_assignment_id;
 if not found then raise exception 'NOT_FOUND'; end if;
 perform private.lock_class(v_a.class_id);perform private.require_active();
 select * into v_c from private.classes where id=v_a.class_id;
 v_teacher:=v_c.teacher_id=v_actor and exists(select 1 from public.profiles where id=v_actor and role='teacher');
 if v_teacher then perform private.own_class(v_c.id);
 elsif v_user<>v_actor or not private.assignment_access(p_assignment_id,v_actor) then raise exception 'NOT_FOUND';end if;
 if not exists(select 1 from private.assignment_members where assignment_id=p_assignment_id and user_id=v_user) then raise exception 'NOT_FOUND'; end if;
 if v_teacher then perform private.finalize_assignment(p_assignment_id); else perform public.finalize_expired_attempts(50); end if;
 return jsonb_build_object('total',(select count(*) from private.quiz_attempts where assignment_id=p_assignment_id and user_id=v_user),
 'items',coalesce((select jsonb_agg(private.attempt_summary(x.id) order by x.started_at desc,x.id) from (select id,started_at from private.quiz_attempts where assignment_id=p_assignment_id and user_id=v_user order by started_at desc,id limit p_limit offset p_offset)x),'[]'::jsonb));
end; $$;
revoke all on function public.get_assignment_attempts(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.get_assignment_attempts(uuid,uuid,integer,integer) to authenticated;
create function private.immutable_assignment_context() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.class_id,new.quiz_id,new.quiz_version_id,new.opens_at,new.closes_at) is distinct from (old.class_id,old.quiz_id,old.quiz_version_id,old.opens_at,old.closes_at) then raise exception 'IMMUTABLE_ASSIGNMENT';end if;
 return new;
end; $$;
create trigger immutable_assignment_context before update on private.assignments for each row execute function private.immutable_assignment_context();
revoke all on function private.immutable_assignment_context() from public,anon,authenticated;
