-- Phase 4. No direct table API; all reports and analytics respect the same review release gate.
create table private.import_batches (
 owner_id uuid not null references public.profiles(id),bank_id uuid not null references private.question_banks(id),client_batch_id uuid not null,
 payload_hash text not null,inserted_count integer not null check(inserted_count between 1 and 50),created_at timestamptz not null default now(),primary key(owner_id,bank_id,client_batch_id)
);
create table private.favorites (
 user_id uuid not null references public.profiles(id),quiz_id uuid not null references public.quizzes(id),created_at timestamptz not null default now(),primary key(user_id,quiz_id)
);
create index favorites_quiz on private.favorites(quiz_id);
create table private.reviews (
 id uuid primary key default gen_random_uuid(),quiz_id uuid not null references public.quizzes(id),user_id uuid not null references public.profiles(id),
 rating integer not null check(rating between 1 and 5),comment text not null default '' check(char_length(comment)<=500),
 status text not null default 'visible' check(status in ('visible','hidden')),deleted_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(quiz_id,user_id)
);
create index reviews_public_list on private.reviews(quiz_id,status,created_at desc,id);
create index reviews_user on private.reviews(user_id);
create table private.reports (
 id uuid primary key default gen_random_uuid(),reporter_id uuid not null references public.profiles(id),target_type text not null check(target_type in ('quiz','version_item','review')),
 quiz_id uuid not null references public.quizzes(id),version_item_id uuid references private.quiz_version_items(id),review_id uuid references private.reviews(id),
 reason text not null check(reason in ('wrong_answer','inappropriate','spam','copyright','other')),details text not null default '' check(char_length(details)<=1000),
 status text not null default 'open' check(status in ('open','in_review','resolved','rejected')),handled_by uuid references public.profiles(id),resolution text,
 created_at timestamptz not null default now(),handled_at timestamptz,
 check((target_type='quiz' and version_item_id is null and review_id is null) or (target_type='version_item' and version_item_id is not null and review_id is null) or (target_type='review' and review_id is not null and version_item_id is null))
);
create index reports_actor on private.reports(reporter_id,created_at desc,id);
create index reports_queue on private.reports(status,created_at,id);
alter table private.import_batches enable row level security;
revoke all on private.import_batches from public,anon,authenticated;
alter table private.favorites enable row level security;
revoke all on private.favorites from public,anon,authenticated;
alter table private.reviews enable row level security;
revoke all on private.reviews from public,anon,authenticated;
alter table private.reports enable row level security;
revoke all on private.reports from public,anon,authenticated;
create function private.review_released(p_attempt private.quiz_attempts) returns boolean language sql stable security definer set search_path='' as $$
 select p_attempt.status<>'in_progress' and exists(select 1 from public.quizzes q join public.quiz_versions v on v.id=p_attempt.version_id where q.id=p_attempt.quiz_id and q.moderation_status='visible' and (v.review_policy='immediate' or (v.review_policy='after_close' and p_attempt.review_release_at<=clock_timestamp())));
$$;
create function private.readable_quiz(p_quiz_id uuid,p_actor uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.quizzes q join public.quiz_versions v on v.id=q.current_version_id join public.profiles p on p.id=q.owner_id join public.subjects s on s.id=v.subject_id join public.categories c on c.id=s.category_id where q.id=p_quiz_id and q.lifecycle='published' and q.moderation_status='visible' and p.status='active' and s.is_active and c.is_active and
 (v.visibility='public' or (exists(select 1 from public.profiles where id=p_actor and status='active') and (q.owner_id=p_actor or (v.visibility='unlisted' and exists(select 1 from private.quiz_access_grants g where g.quiz_id=q.id and g.user_id=p_actor and g.revoked_at is null and (g.expires_at is null or g.expires_at>clock_timestamp())))))));
$$;
create function public.import_questions(p_bank_id uuid,p_rows jsonb,p_client_batch_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_receipt private.import_batches;v_hash text;v_row jsonb;v_count integer;
begin
 perform private.assert_bank(p_bank_id,v_actor);
 if p_client_batch_id is null or p_rows is null or jsonb_typeof(p_rows)<>'array' or octet_length(p_rows::text)>4000000 then raise exception 'VALIDATION_ERROR'; end if;
 v_count:=jsonb_array_length(p_rows);if v_count not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 v_hash:=encode(sha256(convert_to(p_rows::text,'UTF8')),'hex');
 select * into v_receipt from private.import_batches where owner_id=v_actor and bank_id=p_bank_id and client_batch_id=p_client_batch_id;
 if found then
  if v_receipt.payload_hash<>v_hash then raise exception 'IMPORT_BATCH_CONFLICT'; end if;
  return jsonb_build_object('inserted_count',v_receipt.inserted_count,'replayed',true,'batch_id',p_client_batch_id);
 end if;
 perform private.consume_authoring_rate(v_actor,'import_batch',60);
 for v_row in select value from jsonb_array_elements(p_rows) loop
  perform public.save_question(p_bank_id,null,v_row,null);
 end loop;
 insert into private.import_batches(owner_id,bank_id,client_batch_id,payload_hash,inserted_count) values(v_actor,p_bank_id,p_client_batch_id,v_hash,v_count);
 return jsonb_build_object('inserted_count',v_count,'replayed',false,'batch_id',p_client_batch_id);
end; $$;
create function public.generate_draft_items(p_quiz_id uuid,p_bank_id uuid,p_easy_count integer,p_medium_count integer,p_hard_count integer,p_expected_revision integer,p_topic_ids uuid[] default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_bank private.question_banks;v_draft private.quiz_drafts;v_available jsonb;v_items jsonb;v_missing jsonb;v_revision integer;
begin
 perform private.assert_quiz(p_quiz_id,v_actor);v_bank:=private.assert_bank(p_bank_id,v_actor);
 select * into v_draft from private.quiz_drafts where quiz_id=p_quiz_id;
 if p_expected_revision is distinct from v_draft.revision then raise exception 'REVISION_CONFLICT'; end if;
 if v_bank.subject_id<>(v_draft.config->>'subject_id')::uuid then raise exception 'SUBJECT_MISMATCH'; end if;
 if p_easy_count is null or p_medium_count is null or p_hard_count is null or p_easy_count not between 0 and 100 or p_medium_count not between 0 and 100 or p_hard_count not between 0 and 100 or p_easy_count+p_medium_count+p_hard_count not between 1 and 100 or p_topic_ids is null or cardinality(p_topic_ids)>100 then raise exception 'VALIDATION_ERROR'; end if;
 if exists(select 1 from unnest(p_topic_ids) u(topic_id) where u.topic_id is null or not exists(select 1 from public.topics t where t.id=u.topic_id and t.subject_id=v_bank.subject_id and public.is_topic_visible(t.id))) then raise exception 'INVALID_TOPIC'; end if;
 select jsonb_build_object('easy',count(*) filter(where difficulty='easy'),'medium',count(*) filter(where difficulty='medium'),'hard',count(*) filter(where difficulty='hard')) into v_available from private.questions where bank_id=p_bank_id and archived_at is null and group_id is null and (topic_id is null or public.is_topic_visible(topic_id)) and (cardinality(p_topic_ids)=0 or topic_id=any(p_topic_ids));
 v_missing:=jsonb_build_object('easy',greatest(0,p_easy_count-(v_available->>'easy')::integer),'medium',greatest(0,p_medium_count-(v_available->>'medium')::integer),'hard',greatest(0,p_hard_count-(v_available->>'hard')::integer));
 if (v_missing->>'easy')::integer+(v_missing->>'medium')::integer+(v_missing->>'hard')::integer>0 then return jsonb_build_object('ok',false,'error','INSUFFICIENT_QUESTIONS','available',v_available,'missing',v_missing); end if;
 with ranked as (select id,difficulty,row_number() over(partition by difficulty order by random(),id) n from private.questions where bank_id=p_bank_id and archived_at is null and group_id is null and (topic_id is null or public.is_topic_visible(topic_id)) and (cardinality(p_topic_ids)=0 or topic_id=any(p_topic_ids)))
 select coalesce(jsonb_agg(jsonb_build_object('question_id',id,'points_override',null) order by difficulty,n),'[]'::jsonb) into v_items from ranked where n<=case difficulty when 'easy' then p_easy_count when 'medium' then p_medium_count else p_hard_count end;
 v_revision:=public.save_quiz_draft(p_quiz_id,v_draft.config,v_items,p_expected_revision);
 return jsonb_build_object('ok',true,'revision',v_revision,'selected_count',jsonb_array_length(v_items));
end; $$;

create function public.list_my_attempt_history(p_offset integer default 0,p_limit integer default 24,p_status text default null,p_subject_id uuid default null,p_from timestamptz default null,p_to timestamptz default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_finalized jsonb;
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 or (p_status is not null and p_status not in ('in_progress','submitted','expired')) or (p_from is not null and not isfinite(p_from)) or (p_to is not null and not isfinite(p_to)) or (p_from is not null and p_to is not null and p_from>=p_to) then raise exception 'VALIDATION_ERROR'; end if;
 v_finalized:=public.finalize_expired_attempts(50);
 return jsonb_build_object('items',coalesce((select jsonb_agg(private.attempt_summary(a.id) order by a.started_at desc,a.id) from (select a.id,a.started_at from private.quiz_attempts a join public.quiz_versions v on v.id=a.version_id where a.user_id=v_actor and (p_status is null or a.status=p_status) and (p_subject_id is null or v.subject_id=p_subject_id) and (p_from is null or a.started_at>=p_from) and (p_to is null or a.started_at<p_to) order by a.started_at desc,a.id limit p_limit offset p_offset)a),'[]'::jsonb),'pending_finalization',v_finalized->'pending_finalization');
end; $$;
create function public.get_my_dashboard(p_days integer default 30) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_after timestamptz;v_finalized jsonb;v_result jsonb;
begin
 if p_days is null or p_days not between 1 and 365 then raise exception 'VALIDATION_ERROR'; end if;
 v_after:=clock_timestamp()-make_interval(days=>p_days);v_finalized:=public.finalize_expired_attempts(50);
 select jsonb_build_object('attempt_count',count(*),'completed_count',count(*) filter(where status<>'in_progress'),'in_progress_count',count(*) filter(where status='in_progress'),'average_score',round(avg(score_10) filter(where status<>'in_progress'),2),'best_score',max(score_10) filter(where status<>'in_progress')) into v_result from private.quiz_attempts where user_id=v_actor and started_at>=v_after;
 return v_result||jsonb_build_object('pending_finalization',v_finalized->'pending_finalization','days',p_days,
 'recent',coalesce((select jsonb_agg(private.attempt_summary(a.id) order by a.started_at desc,a.id) from (select id,started_at from private.quiz_attempts where user_id=v_actor order by started_at desc,id limit 5)a),'[]'::jsonb),
 'timeline',coalesce((select jsonb_agg(d order by d.day) from (select (started_at at time zone 'UTC')::date as day,count(*) as count,round(avg(score_10),2) as average_score from private.quiz_attempts where user_id=v_actor and status<>'in_progress' and started_at>=v_after group by (started_at at time zone 'UTC')::date)d),'[]'::jsonb),
 'subjects',coalesce((select jsonb_agg(s order by s.name) from (select v.subject_id,t.name,count(*) as count,round(avg(a.score_10),2) as average_score from private.quiz_attempts a join public.quiz_versions v on v.id=a.version_id join public.subjects t on t.id=v.subject_id join public.quizzes q on q.id=a.quiz_id where a.user_id=v_actor and a.status<>'in_progress' and a.started_at>=v_after and q.moderation_status='visible' group by v.subject_id,t.name)s),'[]'::jsonb),
 'topics',coalesce((select jsonb_agg(t order by t.sample_count desc,t.name) from (select i.topic_id,coalesce(i.topic_label,'Chưa gán chủ đề') as name,count(*) as sample_count,case when count(*)>=5 then round(100.0*count(*) filter(where r.is_correct)/count(*),2) else null end as accuracy from private.quiz_attempts a join private.attempt_items ai on ai.attempt_id=a.id join private.quiz_version_items i on i.id=ai.version_item_id join private.attempt_answers r on r.attempt_id=a.id and r.attempt_item_id=ai.id where a.user_id=v_actor and a.started_at>=v_after and private.review_released(a) group by i.topic_id,i.topic_label)t),'[]'::jsonb));
end; $$;
create function public.list_wrong_questions(p_offset integer default 0,p_limit integer default 24,p_subject_id uuid default null,p_topic_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 return coalesce((select jsonb_agg(p.payload order by p.last_seen desc,p.id) from (select t.* from (
 select distinct on(i.id) i.id,a.finalized_at as last_seen,jsonb_build_object('id',i.id,'quiz_id',a.quiz_id,'quiz_title',v.title,'attempt_id',a.id,'type',i.type,'content',i.content_snapshot,'options',i.options_snapshot,'points',i.points,'topic_label',i.topic_label,'answer_key',k.key_snapshot,'explanation',k.explanation_snapshot,'group',case when g.id is null then null else jsonb_build_object('id',g.id,'title',g.title,'passage_blocks',g.passage_snapshot) end) as payload
 from private.quiz_attempts a join public.quiz_versions v on v.id=a.version_id join private.attempt_items ai on ai.attempt_id=a.id join private.attempt_answers r on r.attempt_id=a.id and r.attempt_item_id=ai.id join private.quiz_version_items i on i.id=ai.version_item_id join private.quiz_version_keys k on k.version_item_id=i.id left join private.quiz_version_groups g on g.id=i.group_version_id
 where a.user_id=v_actor and private.review_released(a) and r.is_correct is false and (p_subject_id is null or v.subject_id=p_subject_id) and (p_topic_id is null or i.topic_id=p_topic_id) order by i.id,a.finalized_at desc,a.id)t order by t.last_seen desc,t.id limit p_limit offset p_offset)p),'[]'::jsonb);
end; $$;
create function public.get_creator_analytics(p_quiz_id uuid,p_version_id uuid default null,p_days integer default 30) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_after timestamptz;v_result jsonb;
begin
 perform private.assert_quiz(p_quiz_id,v_actor,false);
 if p_days is null or p_days not between 1 and 365 then raise exception 'VALIDATION_ERROR'; end if;
 if p_version_id is not null and not exists(select 1 from public.quiz_versions where id=p_version_id and quiz_id=p_quiz_id) then raise exception 'NOT_FOUND'; end if;
 v_after:=clock_timestamp()-make_interval(days=>p_days);
 select jsonb_build_object('attempt_count',count(*),'completed_count',count(*) filter(where status<>'in_progress'),'in_progress_count',count(*) filter(where status='in_progress'),'average_score',round(avg(score_10),2),'best_score',max(score_10),'pending_finalization',count(*) filter(where status='in_progress' and deadline_at<=clock_timestamp())) into v_result from private.quiz_attempts where quiz_id=p_quiz_id and assignment_id is null and started_at>=v_after and (p_version_id is null or version_id=p_version_id);
 return v_result||jsonb_build_object('days',p_days,'versions',coalesce((select jsonb_agg(x order by x.version_no desc) from (select v.id as version_id,v.version_no,v.title,count(a.id) as attempt_count,count(a.id) filter(where a.status<>'in_progress') as completed_count,round(avg(a.score_10),2) as average_score from public.quiz_versions v left join private.quiz_attempts a on a.version_id=v.id and a.assignment_id is null and a.started_at>=v_after where v.quiz_id=p_quiz_id and (p_version_id is null or v.id=p_version_id) group by v.id)x),'[]'::jsonb),
 'distribution',coalesce((select jsonb_agg(x order by x.band) from (select least(4,floor(score_10/2)::integer) as band,count(*) as count from private.quiz_attempts where quiz_id=p_quiz_id and assignment_id is null and status<>'in_progress' and started_at>=v_after and (p_version_id is null or version_id=p_version_id) group by least(4,floor(score_10/2)::integer))x),'[]'::jsonb));
end; $$;

create function public.toggle_favorite(p_quiz_id uuid,p_favorite boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();
begin
 if p_favorite is null then raise exception 'VALIDATION_ERROR'; end if;
 if p_favorite then
  if not private.readable_quiz(p_quiz_id,v_actor) then raise exception 'NOT_FOUND'; end if;
  if (select count(*) from private.favorites where user_id=v_actor)>=1000 and not exists(select 1 from private.favorites where user_id=v_actor and quiz_id=p_quiz_id) then raise exception 'QUOTA_EXCEEDED'; end if;
  insert into private.favorites(user_id,quiz_id) values(v_actor,p_quiz_id) on conflict do nothing;
 else delete from private.favorites where user_id=v_actor and quiz_id=p_quiz_id;
 end if;
 return p_favorite;
end; $$;
create function public.list_my_favorites(p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 return coalesce((select jsonb_agg(x.metadata order by x.created_at desc,x.quiz_id) from (select f.quiz_id,f.created_at,private.quiz_metadata(q.current_version_id) metadata from private.favorites f join public.quizzes q on q.id=f.quiz_id where f.user_id=v_actor and private.readable_quiz(q.id,v_actor) order by f.created_at desc,f.quiz_id limit p_limit offset p_offset)x),'[]'::jsonb);
end; $$;
create function public.get_my_quiz_engagement(p_quiz_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 if not private.readable_quiz(p_quiz_id,v_actor) then raise exception 'NOT_FOUND'; end if;
 return jsonb_build_object('favorite',exists(select 1 from private.favorites where user_id=v_actor and quiz_id=p_quiz_id),'my_review',(select jsonb_build_object('id',id,'rating',rating,'comment',comment,'status',status) from private.reviews where user_id=v_actor and quiz_id=p_quiz_id and deleted_at is null),
 'can_review',exists(select 1 from private.quiz_attempts a join public.quizzes q on q.id=a.quiz_id where a.user_id=v_actor and a.quiz_id=p_quiz_id and a.status<>'in_progress' and q.owner_id<>v_actor));
end; $$;
create function public.upsert_review(p_quiz_id uuid,p_rating integer,p_comment text) returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_id uuid;
begin
 if not private.readable_quiz(p_quiz_id,v_actor) then raise exception 'NOT_FOUND'; end if;
 if p_rating is null or p_rating not between 1 and 5 or p_comment is null or char_length(p_comment)>500 then raise exception 'VALIDATION_ERROR'; end if;
 if exists(select 1 from public.quizzes where id=p_quiz_id and owner_id=v_actor) or not exists(select 1 from private.quiz_attempts where quiz_id=p_quiz_id and user_id=v_actor and status<>'in_progress') then raise exception 'REVIEW_NOT_ELIGIBLE'; end if;
 -- Editing does not unhide a moderated review.
 perform private.consume_authoring_rate(v_actor,'review',30);
 insert into private.reviews(quiz_id,user_id,rating,comment) values(p_quiz_id,v_actor,p_rating,btrim(p_comment)) on conflict(quiz_id,user_id) do update set rating=excluded.rating,comment=excluded.comment,deleted_at=null,updated_at=clock_timestamp() returning id into v_id;
 return v_id;
end; $$;
create function public.delete_my_review(p_quiz_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();
begin
 -- Keep FK targets for reports and moderation history. Deleted reviews are hidden, not hard-deleted.
 update private.reviews set deleted_at=clock_timestamp(),comment='',updated_at=clock_timestamp() where user_id=v_actor and quiz_id=p_quiz_id;
end; $$;
create function public.list_quiz_reviews(p_quiz_id uuid,p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 if not private.readable_quiz(p_quiz_id,auth.uid()) then raise exception 'NOT_FOUND'; end if;
 return jsonb_build_object('average_rating',(select round(avg(r.rating),2) from private.reviews r join public.profiles p on p.id=r.user_id where r.quiz_id=p_quiz_id and r.status='visible' and r.deleted_at is null and p.status='active'),'rating_count',(select count(*) from private.reviews r join public.profiles p on p.id=r.user_id where r.quiz_id=p_quiz_id and r.status='visible' and r.deleted_at is null and p.status='active'),
 'items',coalesce((select jsonb_agg(x order by x.created_at desc,x.id) from (select r.id,r.rating,r.comment,r.created_at,p.display_name as author_name from private.reviews r join public.profiles p on p.id=r.user_id where r.quiz_id=p_quiz_id and r.status='visible' and r.deleted_at is null and p.status='active' order by r.created_at desc,r.id limit p_limit offset p_offset)x),'[]'::jsonb));
end; $$;
create function public.get_leaderboard(p_quiz_id uuid,p_offset integer default 0,p_limit integer default 24,p_assignment_id uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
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
create function public.create_report(p_quiz_id uuid,p_reason text,p_details text default '',p_version_item_id uuid default null,p_review_id uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_id uuid;v_type text;
begin
 if p_reason is null or p_reason not in ('wrong_answer','inappropriate','spam','copyright','other') or p_details is null or char_length(p_details)>1000 or (p_version_item_id is not null and p_review_id is not null) then raise exception 'VALIDATION_ERROR'; end if;
 if not exists(select 1 from public.quizzes q join public.quiz_versions v on v.id=q.current_version_id where q.id=p_quiz_id and q.lifecycle='published' and q.moderation_status='visible' and v.allow_report) then raise exception 'NOT_FOUND'; end if;
 if p_version_item_id is not null then
  if not exists(select 1 from private.quiz_attempts a join private.attempt_items ai on ai.attempt_id=a.id where a.user_id=v_actor and a.quiz_id=p_quiz_id and ai.version_item_id=p_version_item_id and private.review_released(a)) then raise exception 'NOT_FOUND'; end if;
  v_type:='version_item';
 else
  if not private.readable_quiz(p_quiz_id,v_actor) then raise exception 'NOT_FOUND'; end if;
  if p_review_id is not null then
   if not exists(select 1 from private.reviews r join public.profiles p on p.id=r.user_id where r.id=p_review_id and r.quiz_id=p_quiz_id and r.status='visible' and r.deleted_at is null and p.status='active') then raise exception 'NOT_FOUND'; end if;
   v_type:='review';
  else v_type:='quiz'; end if;
 end if;
 select id into v_id from private.reports where reporter_id=v_actor and quiz_id=p_quiz_id and target_type=v_type and version_item_id is not distinct from p_version_item_id and review_id is not distinct from p_review_id and reason=p_reason and status in ('open','in_review') order by created_at desc,id limit 1;
 if found then return v_id; end if;
 perform private.consume_authoring_rate(v_actor,'report',10);
 insert into private.reports(reporter_id,target_type,quiz_id,version_item_id,review_id,reason,details) values(v_actor,v_type,p_quiz_id,p_version_item_id,p_review_id,p_reason,btrim(p_details)) returning id into v_id;
 return v_id;
end; $$;
create function public.list_my_reports(p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 return coalesce((select jsonb_agg(x order by x.created_at desc,x.id) from (select id,target_type,quiz_id,reason,details,status,resolution,created_at,handled_at from private.reports where reporter_id=v_actor order by created_at desc,id limit p_limit offset p_offset)x),'[]'::jsonb);
end; $$;
revoke all on all functions in schema private from public,anon,authenticated;
revoke all on function public.import_questions(uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.import_questions(uuid,jsonb,uuid) to authenticated;
revoke all on function public.generate_draft_items(uuid,uuid,integer,integer,integer,integer,uuid[]) from public,anon,authenticated;
grant execute on function public.generate_draft_items(uuid,uuid,integer,integer,integer,integer,uuid[]) to authenticated;
revoke all on function public.list_my_attempt_history(integer,integer,text,uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.list_my_attempt_history(integer,integer,text,uuid,timestamptz,timestamptz) to authenticated;
revoke all on function public.get_my_dashboard(integer) from public,anon,authenticated;
grant execute on function public.get_my_dashboard(integer) to authenticated;
revoke all on function public.list_wrong_questions(integer,integer,uuid,uuid) from public,anon,authenticated;
grant execute on function public.list_wrong_questions(integer,integer,uuid,uuid) to authenticated;
revoke all on function public.get_creator_analytics(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.get_creator_analytics(uuid,uuid,integer) to authenticated;
revoke all on function public.toggle_favorite(uuid,boolean) from public,anon,authenticated;
grant execute on function public.toggle_favorite(uuid,boolean) to authenticated;
revoke all on function public.list_my_favorites(integer,integer) from public,anon,authenticated;
grant execute on function public.list_my_favorites(integer,integer) to authenticated;
revoke all on function public.get_my_quiz_engagement(uuid) from public,anon,authenticated;
grant execute on function public.get_my_quiz_engagement(uuid) to authenticated;
revoke all on function public.upsert_review(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.upsert_review(uuid,integer,text) to authenticated;
revoke all on function public.delete_my_review(uuid) from public,anon,authenticated;
grant execute on function public.delete_my_review(uuid) to authenticated;
revoke all on function public.list_quiz_reviews(uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.list_quiz_reviews(uuid,integer,integer) to authenticated;
revoke all on function public.get_leaderboard(uuid,integer,integer,uuid) from public,anon,authenticated;
grant execute on function public.get_leaderboard(uuid,integer,integer,uuid) to authenticated;
revoke all on function public.create_report(uuid,text,text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.create_report(uuid,text,text,uuid,uuid) to authenticated;
revoke all on function public.list_my_reports(integer,integer) from public,anon,authenticated;
grant execute on function public.list_my_reports(integer,integer) to authenticated;
grant execute on function public.list_quiz_reviews(uuid,integer,integer) to anon;
grant execute on function public.get_leaderboard(uuid,integer,integer,uuid) to anon;

create or replace function private.quiz_metadata(p_version uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',q.id,'version_id',v.id,'version_no',v.version_no,'title',v.title,'description',v.description,'subject_id',v.subject_id,'subject_name',s.name,'category_id',s.category_id,'difficulty',v.difficulty,'mode',v.mode,'visibility',v.visibility,'duration_seconds',v.duration_seconds,'max_attempts',v.max_attempts,'opens_at',v.opens_at,'closes_at',v.closes_at,'review_policy',v.review_policy,'passing_score',v.passing_score,'question_count',v.question_count,'total_points',v.total_points,'published_at',v.published_at,'author_name',p.display_name,'allow_report',v.allow_report,'leaderboard_enabled',v.leaderboard_enabled)
 from public.quiz_versions v join public.quizzes q on q.id=v.quiz_id join public.subjects s on s.id=v.subject_id join public.profiles p on p.id=q.owner_id where v.id=p_version;
$$;
