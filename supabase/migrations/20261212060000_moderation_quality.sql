-- Phase 6: scoped moderation; persistent cutoff events prevent unhide/unban reviving an old attempt.
create table private.quiz_restrictions (
 quiz_id uuid not null references public.quizzes(id) on delete cascade,revoked_at timestamptz not null,primary key(quiz_id,revoked_at)
);
create table private.actor_revocations (
 user_id uuid not null references public.profiles(id) on delete cascade,event_type text not null check(event_type in ('account','teacher')),revoked_at timestamptz not null,primary key(user_id,event_type,revoked_at)
);
alter table private.quiz_restrictions enable row level security;
alter table private.actor_revocations enable row level security;
revoke all on private.quiz_restrictions,private.actor_revocations from public,anon,authenticated;
insert into private.quiz_restrictions(quiz_id,revoked_at) select id,clock_timestamp() from public.quizzes where moderation_status='hidden';
insert into private.actor_revocations(user_id,event_type,revoked_at)
 select p.id,'account',coalesce(l.created_at,p.updated_at) from public.profiles p left join private.audit_logs l on l.target_id=p.id and l.action='set_user_status' and l.metadata->>'after'='suspended' where l.id is not null or p.status='suspended' on conflict do nothing;
insert into private.actor_revocations(user_id,event_type,revoked_at) select user_id,'teacher',revoked_at from private.actor_revocations where event_type='account' on conflict do nothing;
insert into private.actor_revocations(user_id,event_type,revoked_at) select p.id,'teacher',l.created_at from private.audit_logs l join public.profiles p on p.id=l.target_id where l.action='set_user_role' and l.metadata->>'before'='teacher' and l.metadata->>'after'<>'teacher' on conflict do nothing;
create function private.record_quiz_restriction() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.moderation_status='hidden' and old.moderation_status<>'hidden' then insert into private.quiz_restrictions(quiz_id,revoked_at) values(new.id,clock_timestamp());end if;return new;
end; $$;
create trigger record_quiz_restriction after update of moderation_status on public.quizzes for each row execute function private.record_quiz_restriction();
create function private.record_actor_revocation() returns trigger language plpgsql security definer set search_path='' as $$
declare v_now timestamptz:=clock_timestamp();
begin
 if new.status='suspended' and old.status<>'suspended' then
  insert into private.actor_revocations(user_id,event_type,revoked_at) values(new.id,'account',v_now),(new.id,'teacher',v_now);
 elsif old.role='teacher' and new.role<>'teacher' then insert into private.actor_revocations(user_id,event_type,revoked_at) values(new.id,'teacher',v_now);end if;return new;
end; $$;
create trigger record_actor_revocation after update of status,role on public.profiles for each row execute function private.record_actor_revocation();
create function private.attempt_revocation_at(p_a private.quiz_attempts) returns timestamptz language sql stable security definer set search_path='' as $$
 select least(p_a.revoked_at,
 (select min(revoked_at) from private.quiz_restrictions where quiz_id=p_a.quiz_id and revoked_at>=p_a.started_at),
 (select min(revoked_at) from private.actor_revocations where user_id=p_a.user_id and event_type='account' and revoked_at>=p_a.started_at),
 (select min(r.revoked_at) from private.assignments a join private.classes c on c.id=a.class_id join private.actor_revocations r on r.user_id=c.teacher_id where a.id=p_a.assignment_id and r.event_type='teacher' and r.revoked_at>=p_a.started_at));
$$;
create or replace function private.attempt_blocked(p_attempt private.quiz_attempts) returns boolean language sql stable security definer set search_path='' as $$
 select private.attempt_revocation_at(p_attempt) is not null or not exists(select 1 from public.quizzes where id=p_attempt.quiz_id and moderation_status='visible') or (p_attempt.assignment_id is not null and not private.assignment_access(p_attempt.assignment_id,p_attempt.user_id));
$$;
create or replace function private.revoke_attempt(p_id uuid,p_now timestamptz) returns void language plpgsql security definer set search_path='' as $$
declare v_a private.quiz_attempts;v_cutoff timestamptz;
begin
 select * into v_a from private.quiz_attempts where id=p_id;
 v_cutoff:=least(p_now,private.attempt_revocation_at(v_a));
 update private.quiz_attempts set revoked_at=v_cutoff where id=p_id and revoked_at is null;
 if found then insert into private.audit_logs(actor_id,action,target_type,target_id,metadata) values(auth.uid(),'finalize_revoked_attempt','attempt',p_id,'{"reason":"access_revoked_or_hidden"}'::jsonb);end if;
end; $$;
create or replace function public.finalize_expired_attempts(p_limit integer default 50) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_a private.quiz_attempts;v_now timestamptz;v_count integer:=0;v_pending integer;
begin
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR';end if;
 for v_a in select qa.* from private.quiz_attempts qa where user_id=v_actor and status='in_progress' and (deadline_at<=clock_timestamp() or private.attempt_blocked(qa)) order by deadline_at,id limit p_limit for update skip locked loop
  v_now:=clock_timestamp();if private.attempt_blocked(v_a) then perform private.revoke_attempt(v_a.id,v_now);end if;
  perform private.finalize_attempt(v_a.id,'expired',v_now);v_count:=v_count+1;
 end loop;
 select count(*) into v_pending from private.quiz_attempts qa where user_id=v_actor and status='in_progress' and (deadline_at<=clock_timestamp() or private.attempt_blocked(qa));
 return jsonb_build_object('finalized',v_count,'pending_finalization',v_pending);
end; $$;

create function private.require_moderator(p_lock boolean default false) returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid;
begin
 if p_lock then perform pg_catalog.pg_advisory_xact_lock(12012026,1);end if;
 v_actor:=private.require_active();
 if not exists(select 1 from public.profiles where id=v_actor and role in ('moderator','admin')) then raise exception 'FORBIDDEN';end if;
 return v_actor;
end; $$;
create function private.moderatable_quiz(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.quizzes q left join public.quiz_versions v on v.id=q.current_version_id where q.id=p_id and (v.visibility='public' or exists(select 1 from private.reports where quiz_id=q.id)));
$$;
create function private.moderatable_review(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.reviews r join public.quizzes q on q.id=r.quiz_id left join public.quiz_versions v on v.id=q.current_version_id where r.id=p_id and (v.visibility='public' or exists(select 1 from private.reports where review_id=r.id)));
$$;
create function public.get_admin_metrics() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_moderator();v_data jsonb;
begin
 select jsonb_build_object('open_reports',count(*) filter(where status='open'),'in_review_reports',count(*) filter(where status='in_review'),'resolved_reports',count(*) filter(where status='resolved'),'rejected_reports',count(*) filter(where status='rejected')) into v_data from private.reports;
 return v_data||jsonb_build_object('hidden_quizzes',(select count(*) from public.quizzes where moderation_status='hidden' and private.moderatable_quiz(id)),'hidden_reviews',(select count(*) from private.reviews where status='hidden' and deleted_at is null and private.moderatable_review(id)));
end; $$;
create function public.list_admin_reports(p_offset integer default 0,p_limit integer default 24,p_status text default null,p_target_type text default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.require_moderator();
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 or (p_status is not null and p_status not in ('open','in_review','resolved','rejected')) or (p_target_type is not null and p_target_type not in ('quiz','review','version_item')) then raise exception 'VALIDATION_ERROR';end if;
 return coalesce((select jsonb_agg(x order by x.created_at,x.id) from (select id,quiz_id,target_type,reason,details,status,resolution,created_at,handled_at from private.reports where (p_status is null or status=p_status) and (p_target_type is null or target_type=p_target_type) order by created_at,id limit p_limit offset p_offset)x),'[]'::jsonb);
end; $$;
create function public.get_moderation_report(p_report_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_r private.reports;v_context jsonb;v_q jsonb;
begin
 perform private.require_moderator();
 select * into v_r from private.reports where id=p_report_id;
 if not found then raise exception 'NOT_FOUND';end if;
 select jsonb_build_object('id',q.id,'title',coalesce(v.title,'Đề chưa có version'),'description',v.description,'moderation_status',q.moderation_status,'visibility',v.visibility) into v_q from public.quizzes q left join public.quiz_versions v on v.id=q.current_version_id where q.id=v_r.quiz_id;
 if v_r.target_type='version_item' then
  select jsonb_build_object('id',i.id,'type',i.type,'content',i.content_snapshot,'options',i.options_snapshot,'group',case when g.id is null then null else jsonb_build_object('title',g.title,'passage_blocks',g.passage_snapshot) end) into v_context from private.quiz_version_items i left join private.quiz_version_groups g on g.id=i.group_version_id where i.id=v_r.version_item_id;
 elsif v_r.target_type='review' then
  select jsonb_build_object('id',r.id,'rating',r.rating,'comment',r.comment,'status',r.status,'deleted',r.deleted_at is not null) into v_context from private.reviews r where r.id=v_r.review_id;
 else v_context:='null'::jsonb;end if;
 -- Only the reported snapshot/review: never source banks, answer keys, response, roster or access code.
 return jsonb_build_object('id',v_r.id,'quiz',v_q,'target_type',v_r.target_type,'reason',v_r.reason,'details',v_r.details,'status',v_r.status,'resolution',v_r.resolution,'context',v_context,'created_at',v_r.created_at);
end; $$;
create function public.list_moderation_content(p_kind text,p_offset integer default 0,p_limit integer default 24,p_status text default 'hidden') returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.require_moderator();
 if p_kind is null or p_kind not in ('quiz','review') or p_status is null or p_status not in ('visible','hidden') or p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR';end if;
 if p_kind='quiz' then
  return coalesce((select jsonb_agg(x order by x.created_at desc,x.id) from (select q.id,v.title,q.moderation_status as status,q.created_at from public.quizzes q left join public.quiz_versions v on v.id=q.current_version_id where q.moderation_status=p_status and private.moderatable_quiz(q.id) order by q.created_at desc,q.id limit p_limit offset p_offset)x),'[]'::jsonb);
 end if;
 return coalesce((select jsonb_agg(x order by x.created_at desc,x.id) from (select r.id,r.quiz_id,r.comment as title,r.status,r.created_at from private.reviews r where r.status=p_status and r.deleted_at is null and private.moderatable_review(r.id) order by r.created_at desc,r.id limit p_limit offset p_offset)x),'[]'::jsonb);
end; $$;
create function public.moderate_quiz(p_quiz_id uuid,p_status text,p_reason text,p_expected_status text) returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_moderator(true);v_q public.quizzes;
begin
 if p_status is null or p_status not in ('hidden','visible') or p_reason is null or char_length(btrim(p_reason)) not between 5 and 1000 then raise exception 'VALIDATION_ERROR';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('quiz-access:'||p_quiz_id::text,0));
 select * into v_q from public.quizzes where id=p_quiz_id for update;
 if not found or not private.moderatable_quiz(p_quiz_id) then raise exception 'NOT_FOUND';end if;
 if v_q.moderation_status=p_status then return;end if;
 if p_expected_status is distinct from v_q.moderation_status then raise exception 'REVISION_CONFLICT';end if;
 update public.quizzes set moderation_status=p_status where id=p_quiz_id;
 insert into private.audit_logs(actor_id,action,target_type,target_id,metadata) values(v_actor,'moderate_quiz','quiz',p_quiz_id,jsonb_build_object('before',v_q.moderation_status,'after',p_status,'reason',btrim(p_reason)));
end; $$;
create function public.moderate_review(p_review_id uuid,p_status text,p_reason text,p_expected_status text) returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_moderator(true);v_r private.reviews;
begin
 if p_status is null or p_status not in ('hidden','visible') or p_reason is null or char_length(btrim(p_reason)) not between 5 and 1000 then raise exception 'VALIDATION_ERROR';end if;
 select * into v_r from private.reviews where id=p_review_id for update;
 if not found or not private.moderatable_review(p_review_id) then raise exception 'NOT_FOUND';end if;
 if v_r.deleted_at is not null then raise exception 'CONTENT_DELETED';end if;
 if v_r.status=p_status then return;end if;
 if p_expected_status is distinct from v_r.status then raise exception 'REVISION_CONFLICT';end if;
 update private.reviews set status=p_status,updated_at=clock_timestamp() where id=p_review_id;
 insert into private.audit_logs(actor_id,action,target_type,target_id,metadata) values(v_actor,'moderate_review','review',p_review_id,jsonb_build_object('before',v_r.status,'after',p_status,'reason',btrim(p_reason)));
end; $$;
create function public.resolve_report(p_report_id uuid,p_status text,p_resolution text,p_expected_status text) returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_moderator(true);v_r private.reports;
begin
 if p_status is null or p_status not in ('open','in_review','resolved','rejected') or p_resolution is null or char_length(btrim(p_resolution)) not between 5 and 1000 then raise exception 'VALIDATION_ERROR';end if;
 select * into v_r from private.reports where id=p_report_id for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if v_r.status=p_status and v_r.resolution=btrim(p_resolution) then return;end if;
 if p_expected_status is distinct from v_r.status then raise exception 'REVISION_CONFLICT';end if;
 update private.reports set status=p_status,resolution=btrim(p_resolution),handled_by=v_actor,handled_at=clock_timestamp() where id=p_report_id;
 insert into private.audit_logs(actor_id,action,target_type,target_id,metadata) values(v_actor,'resolve_report','report',p_report_id,jsonb_build_object('before',v_r.status,'after',p_status,'reason',btrim(p_resolution)));
end; $$;
create function public.list_moderation_audit(p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.require_moderator();
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR';end if;
 return coalesce((select jsonb_agg(x order by x.created_at desc,x.id) from (select l.id,l.action,l.target_type,l.target_id,l.metadata,l.created_at,coalesce(p.display_name,'Tài khoản đã xóa') as actor_name from private.audit_logs l left join public.profiles p on p.id=l.actor_id where l.action in ('moderate_quiz','moderate_review','resolve_report') order by l.created_at desc,l.id limit p_limit offset p_offset)x),'[]'::jsonb);
end; $$;
create function public.finalize_moderated_quiz(p_quiz_id uuid,p_limit integer default 50) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_a private.quiz_attempts;v_count integer:=0;v_pending integer;v_now timestamptz;
begin
 perform private.require_moderator(true);
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR';end if;
 if not private.moderatable_quiz(p_quiz_id) then raise exception 'NOT_FOUND';end if;
 -- A separate transaction from hide: never hold quiz row lock while taking attempt locks.
 for v_a in select qa.* from private.quiz_attempts qa where quiz_id=p_quiz_id and status='in_progress' and private.attempt_revocation_at(qa) is not null order by id limit p_limit for update skip locked loop
  v_now:=clock_timestamp();perform private.revoke_attempt(v_a.id,v_now);perform private.finalize_attempt(v_a.id,'expired',v_now);v_count:=v_count+1;
 end loop;
 select count(*) into v_pending from private.quiz_attempts qa where quiz_id=p_quiz_id and status='in_progress' and private.attempt_revocation_at(qa) is not null;
 return jsonb_build_object('finalized',v_count,'pending_finalization',v_pending);
end; $$;

-- Retained version quota checked after publish's unchanged-content shortcut (INSERT trigger).
create function private.guard_version_quota() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.quizzes where id=new.quiz_id for update;
 if (select count(*) from public.quiz_versions where quiz_id=new.quiz_id)>=100 then raise exception 'QUOTA_EXCEEDED';end if;
 return new;
end; $$;
create trigger guard_version_quota before insert on public.quiz_versions for each row execute function private.guard_version_quota();
create function public.get_platform_usage() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.require_active(true);
 return jsonb_build_object('database_bytes',pg_database_size(current_database()),'profiles',(select count(*) from public.profiles),'banks',(select count(*) from private.question_banks),'source_questions',(select count(*) from private.questions),'quizzes',(select count(*) from public.quizzes),'versions',(select count(*) from public.quiz_versions),'attempts',(select count(*) from private.quiz_attempts),'classes',(select count(*) from private.classes),'reports',(select count(*) from private.reports),'limits',jsonb_build_object('banks_per_owner',50,'questions_per_owner',5000,'quizzes_per_owner',100,'versions_per_quiz',100,'retained_classes_per_teacher',10,'retained_members_per_class',50,'assignments_per_class',100));
end; $$;
revoke all on all functions in schema private from public,anon,authenticated;

revoke all on function public.get_admin_metrics() from public,anon,authenticated;
grant execute on function public.get_admin_metrics() to authenticated;

revoke all on function public.list_admin_reports(integer,integer,text,text) from public,anon,authenticated;
grant execute on function public.list_admin_reports(integer,integer,text,text) to authenticated;

revoke all on function public.get_moderation_report(uuid) from public,anon,authenticated;
grant execute on function public.get_moderation_report(uuid) to authenticated;

revoke all on function public.list_moderation_content(text,integer,integer,text) from public,anon,authenticated;
grant execute on function public.list_moderation_content(text,integer,integer,text) to authenticated;

revoke all on function public.moderate_quiz(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.moderate_quiz(uuid,text,text,text) to authenticated;

revoke all on function public.moderate_review(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.moderate_review(uuid,text,text,text) to authenticated;

revoke all on function public.resolve_report(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.resolve_report(uuid,text,text,text) to authenticated;

revoke all on function public.list_moderation_audit(integer,integer) from public,anon,authenticated;
grant execute on function public.list_moderation_audit(integer,integer) to authenticated;

revoke all on function public.finalize_moderated_quiz(uuid,integer) from public,anon,authenticated;
grant execute on function public.finalize_moderated_quiz(uuid,integer) to authenticated;

revoke all on function public.get_platform_usage() from public,anon,authenticated;
grant execute on function public.get_platform_usage() to authenticated;
-- Scope lookups and assignment history, matched to the actual filters/order.
create index reports_quiz on private.reports(quiz_id);
create index reports_review on private.reports(review_id) where review_id is not null;
create index reports_version_item on private.reports(version_item_id) where version_item_id is not null;
drop index private.attempts_assignment;
create index attempts_assignment on private.quiz_attempts(assignment_id,user_id,started_at desc,id) where assignment_id is not null;

create or replace function public.get_quiz_detail(p_quiz_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_quiz public.quizzes;v_version public.quiz_versions;v_attempt private.quiz_attempts;v_active boolean;v_count integer;v_remaining integer;v_reason text;v_now timestamptz:=clock_timestamp();
begin
 select exists(select 1 from public.profiles where id=auth.uid() and status='active') into v_active;
 select * into v_quiz from public.quizzes where id=p_quiz_id and moderation_status='visible';
 if not found then raise exception 'NOT_FOUND'; end if;
 if v_active then
  select qa.* into v_attempt from private.quiz_attempts qa where not private.attempt_blocked(qa) and user_id=auth.uid() and quiz_id=p_quiz_id and assignment_id is null and status='in_progress' and revoked_at is null and (deadline_at is null or deadline_at>v_now);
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

create or replace function public.get_assignment_detail(p_assignment_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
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
 select qa.* into v_active from private.quiz_attempts qa where not private.attempt_blocked(qa) and assignment_id=p_assignment_id and user_id=v_actor and status='in_progress' and revoked_at is null and (deadline_at is null or deadline_at>v_now);
 select count(*) into v_count from private.quiz_attempts where assignment_id=p_assignment_id and user_id=v_actor;
 v_reason:=case when v_teacher then 'FORBIDDEN' when v_active.id is not null then null when v_a.status<>'active' or v_c.status<>'active' then 'ASSIGNMENT_CLOSED' when greatest(v_a.opens_at,v_v.opens_at)>v_now then 'QUIZ_NOT_OPEN' when least(v_a.closes_at,v_v.closes_at)<=v_now then 'ASSIGNMENT_CLOSED' when not exists(select 1 from public.quizzes where id=v_a.quiz_id and lifecycle='published') then 'QUIZ_NOT_PUBLISHED' when not exists(select 1 from public.subjects s join public.categories c on c.id=s.category_id where s.id=v_v.subject_id and s.is_active and c.is_active) then 'INVALID_SUBJECT' when v_v.max_attempts is not null and v_count>=v_v.max_attempts then 'ATTEMPT_LIMIT_REACHED' else null end;
 return private.quiz_metadata(v_v.id)||jsonb_build_object('assignment_id',v_a.id,'class_id',v_c.id,'class_name',v_c.name,'class_status',v_c.status,'assignment_title',v_a.title,'assignment_status',v_a.status,'assignment_opens_at',v_a.opens_at,'assignment_closes_at',v_a.closes_at,'is_teacher',v_teacher,'attempt_available',v_reason is null,'start_error',v_reason,'resumable_attempt_id',v_active.id,'remaining_attempts',case when v_v.max_attempts is null then null else greatest(0,v_v.max_attempts-v_count) end);
end; $$;
-- Serialize authorization with hide/suspend COMMIT, not just a snapshot of the old state.
-- Shared actor(s) -> shared quiz -> class -> attempt -> quiz row. Staff mutations use
-- the exclusive matching access lock before changing a profile/quiz row.
create function private.lock_attempt_access(p_quiz uuid,p_actor uuid,p_assignment uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 for v_id in select id from (select p_actor as id union select c.teacher_id from private.assignments a join private.classes c on c.id=a.class_id where a.id=p_assignment)actors where id is not null order by id loop
  perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended('actor-access:'||v_id::text,0));
 end loop;
 perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended('quiz-access:'||p_quiz::text,0));
end; $$;
create or replace function private.lock_my_attempt(p_id uuid) returns private.quiz_attempts language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_a private.quiz_attempts;v_class uuid;
begin
 select * into v_a from private.quiz_attempts where id=p_id and user_id=v_actor;
 if not found then raise exception 'NOT_FOUND';end if;
 perform private.lock_attempt_access(v_a.quiz_id,v_actor,v_a.assignment_id);
 select class_id into v_class from private.assignments where id=v_a.assignment_id;
 if v_class is not null then perform private.lock_class(v_class);end if;
 perform private.require_active();
 select * into v_a from private.quiz_attempts where id=p_id and user_id=v_actor for update;
 return v_a;
end; $$;
create or replace function private.require_teacher() returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended('actor-access:'||v_actor::text,0));
 perform private.require_active();
 if not exists(select 1 from public.profiles where id=v_actor and role='teacher') then raise exception 'FORBIDDEN';end if;
 return v_actor;
end; $$;

create or replace function public.start_attempt(p_quiz_id uuid,p_client_request_id uuid,p_assignment_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_quiz public.quizzes;v_version public.quiz_versions;v_attempt private.quiz_attempts;v_now timestamptz;v_deadline timestamptz;v_id uuid;v_scope text:=case when p_assignment_id is null then 'quiz:'||p_quiz_id::text else 'assignment:'||p_assignment_id::text end;v_assignment private.assignments;v_class private.classes;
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

create or replace function private.set_user_access(p_user_id uuid,p_value text,p_kind text) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; v_target public.profiles;
begin
 perform pg_catalog.pg_advisory_xact_lock(12012026,1);
 v_actor := private.require_active(true);
 if (p_kind='role' and (p_value is null or p_value not in ('member','teacher','moderator','admin')))
 or (p_kind='status' and (p_value is null or p_value not in ('active','suspended'))) then raise exception 'VALIDATION_ERROR'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('actor-access:'||p_user_id::text,0));
 select * into v_target from public.profiles where id=p_user_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if p_user_id=v_actor and ((p_kind='role' and p_value<>'admin') or (p_kind='status' and p_value<>'active')) then raise exception 'SELF_ACCESS_CHANGE'; end if;
 if v_target.role='admin' and v_target.status='active'
 and ((p_kind='role' and p_value<>'admin') or (p_kind='status' and p_value<>'active'))
 and (select count(*) from public.profiles where role='admin' and status='active')<=1 then raise exception 'LAST_ADMIN'; end if;
 if p_kind='role' then update public.profiles set role=p_value where id=p_user_id;
 else update public.profiles set status=p_value where id=p_user_id; end if;
 insert into private.audit_logs(actor_id,action,target_type,target_id,metadata)
 values(v_actor,'set_user_'||p_kind,'profile',p_user_id,jsonb_build_object('before',case when p_kind='role' then v_target.role else v_target.status end,'after',p_value));
end; $$;

revoke all on all functions in schema private from public,anon,authenticated;
