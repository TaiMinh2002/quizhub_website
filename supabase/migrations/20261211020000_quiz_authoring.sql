-- Phase 2. Private authoring, immutable versions and metadata-only catalog.
create table private.question_banks (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id),
 subject_id uuid not null references public.subjects(id), title text not null check(char_length(btrim(title)) between 2 and 150),
 description text not null default '' check(char_length(description)<=1000), revision integer not null default 1,
 archived_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index question_banks_owner_idx on private.question_banks(owner_id,created_at desc,id);
create index question_banks_subject_idx on private.question_banks(subject_id);
create table private.question_groups (
 id uuid primary key default gen_random_uuid(),bank_id uuid not null references private.question_banks(id),
 title text not null check(char_length(btrim(title)) between 2 and 150), passage_blocks jsonb not null,
 revision integer not null default 1,archived_at timestamptz,updated_at timestamptz not null default now()
);
create index question_groups_bank_idx on private.question_groups(bank_id);
create table private.questions (
 id uuid primary key default gen_random_uuid(),bank_id uuid not null references private.question_banks(id),
 topic_id uuid references public.topics(id),group_id uuid references private.question_groups(id),
 type text not null check(type in ('single_choice','multiple_choice','true_false','fill_blank')),
 content jsonb not null,options jsonb not null default '[]',tags text[] not null default '{}',
 difficulty text not null check(difficulty in ('easy','medium','hard')),points integer not null check(points between 1 and 100),
 revision integer not null default 1,archived_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index questions_bank_idx on private.questions(bank_id,created_at desc,id);
create index questions_topic_idx on private.questions(topic_id);
create index questions_group_idx on private.questions(group_id);
create table private.answer_keys(question_id uuid primary key references private.questions(id),key jsonb not null,explanation jsonb not null);
create table public.quizzes (
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references public.profiles(id),
 lifecycle text not null default 'draft' check(lifecycle in ('draft','published','archived')),
 current_version_id uuid,moderation_status text not null default 'visible' check(moderation_status in ('visible','hidden')),
 created_at timestamptz not null default now(),archived_at timestamptz
);
create index quizzes_owner_idx on public.quizzes(owner_id,created_at desc,id);
create table public.quiz_versions (
 id uuid primary key default gen_random_uuid(),quiz_id uuid not null references public.quizzes(id),version_no integer not null,
 title text not null,description text not null,subject_id uuid not null references public.subjects(id),
 difficulty text not null,mode text not null,visibility text not null,duration_seconds integer,max_attempts integer,
 opens_at timestamptz,closes_at timestamptz,review_policy text not null,shuffle_questions boolean not null,shuffle_options boolean not null,
 passing_score numeric not null,leaderboard_enabled boolean not null,allow_report boolean not null,
 question_count integer not null check(question_count between 1 and 100),total_points integer not null check(total_points>0),
 source_fingerprint text not null,published_at timestamptz not null default now(),unique(quiz_id,version_no),unique(quiz_id,id)
);
alter table public.quizzes add constraint quizzes_current_version_fk foreign key(id,current_version_id) references public.quiz_versions(quiz_id,id);
create index quiz_versions_subject_idx on public.quiz_versions(subject_id,published_at desc,id);
create table private.quiz_drafts (
 quiz_id uuid primary key references public.quizzes(id),config jsonb not null,revision integer not null default 1,updated_at timestamptz not null default now()
);
create table private.quiz_draft_items (
 quiz_id uuid not null references private.quiz_drafts(quiz_id),question_id uuid not null references private.questions(id),position integer not null,
 points_override integer check(points_override between 1 and 100),primary key(quiz_id,question_id),unique(quiz_id,position)
);
create index quiz_draft_items_question_idx on private.quiz_draft_items(question_id);
create table private.quiz_version_groups (
 id uuid primary key default gen_random_uuid(),version_id uuid not null references public.quiz_versions(id),
 source_group_id uuid references private.question_groups(id),title text not null,passage_snapshot jsonb not null,unique(version_id,id)
);
create table private.quiz_version_items (
 id uuid primary key default gen_random_uuid(),version_id uuid not null references public.quiz_versions(id),source_question_id uuid references private.questions(id),
 group_version_id uuid,topic_id uuid references public.topics(id),topic_label text,type text not null,content_snapshot jsonb not null,options_snapshot jsonb not null,
 tags text[] not null default '{}',position integer not null,difficulty text not null,points integer not null,
 unique(version_id,position),foreign key(version_id,group_version_id) references private.quiz_version_groups(version_id,id)
);
create index quiz_version_items_source_idx on private.quiz_version_items(source_question_id);
create index quiz_version_items_topic_idx on private.quiz_version_items(topic_id);
create table private.quiz_version_keys (
 version_item_id uuid primary key references private.quiz_version_items(id),key_snapshot jsonb not null,explanation_snapshot jsonb not null
);
create table private.quiz_access_codes (
 quiz_id uuid primary key references public.quizzes(id),code_hash text not null unique,expires_at timestamptz,created_at timestamptz not null default now()
);
create table private.quiz_access_grants (
 quiz_id uuid not null references public.quizzes(id),user_id uuid not null references public.profiles(id),granted_at timestamptz not null default now(),expires_at timestamptz,revoked_at timestamptz,
 primary key(quiz_id,user_id)
);
create index quiz_access_grants_user_idx on private.quiz_access_grants(user_id);
create table private.rate_limits (
 actor_id uuid not null references public.profiles(id),action text not null,window_start timestamptz not null,counter integer not null default 0,
 primary key(actor_id,action,window_start)
);
-- No direct table privileges or RLS policies: all business access goes through allowlisted RPCs.
alter table private.question_banks enable row level security;
revoke all on private.question_banks from public, anon, authenticated;
alter table private.question_groups enable row level security;
revoke all on private.question_groups from public, anon, authenticated;
alter table private.questions enable row level security;
revoke all on private.questions from public, anon, authenticated;
alter table private.answer_keys enable row level security;
revoke all on private.answer_keys from public, anon, authenticated;
alter table public.quizzes enable row level security;
revoke all on public.quizzes from public, anon, authenticated;
alter table public.quiz_versions enable row level security;
revoke all on public.quiz_versions from public, anon, authenticated;
alter table private.quiz_drafts enable row level security;
revoke all on private.quiz_drafts from public, anon, authenticated;
alter table private.quiz_draft_items enable row level security;
revoke all on private.quiz_draft_items from public, anon, authenticated;
alter table private.quiz_version_groups enable row level security;
revoke all on private.quiz_version_groups from public, anon, authenticated;
alter table private.quiz_version_items enable row level security;
revoke all on private.quiz_version_items from public, anon, authenticated;
alter table private.quiz_version_keys enable row level security;
revoke all on private.quiz_version_keys from public, anon, authenticated;
alter table private.quiz_access_codes enable row level security;
revoke all on private.quiz_access_codes from public, anon, authenticated;
alter table private.quiz_access_grants enable row level security;
revoke all on private.quiz_access_grants from public, anon, authenticated;
alter table private.rate_limits enable row level security;
revoke all on private.rate_limits from public, anon, authenticated;

create function private.creator_actor() returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid;
begin
 v_actor:=private.require_active();
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creator:'||v_actor::text,0));
 return private.require_active();
end; $$;
create function private.assert_subject(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.subjects s join public.categories c on c.id=s.category_id where s.id=p_id and s.is_active and c.is_active) then raise exception 'INVALID_SUBJECT'; end if;
end; $$;
create function private.assert_bank(p_id uuid,p_actor uuid,p_active boolean default true) returns private.question_banks language plpgsql security definer set search_path='' as $$
declare v_bank private.question_banks;
begin
 select * into v_bank from private.question_banks where id=p_id and owner_id=p_actor;
 if not found then raise exception 'NOT_FOUND'; end if;
 if p_active and v_bank.archived_at is not null then raise exception 'SOURCE_ARCHIVED'; end if;
 return v_bank;
end; $$;
create function private.assert_quiz(p_id uuid,p_actor uuid,p_active boolean default true) returns public.quizzes language plpgsql security definer set search_path='' as $$
declare v_quiz public.quizzes;
begin
 select * into v_quiz from public.quizzes where id=p_id and owner_id=p_actor for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if p_active and (v_quiz.lifecycle='archived' or v_quiz.moderation_status='hidden') then raise exception 'SOURCE_ARCHIVED'; end if;
 return v_quiz;
end; $$;
create function private.validate_blocks(p_blocks jsonb,p_max integer) returns void language plpgsql immutable set search_path='' as $$
declare v_block jsonb;v_length integer:=0;
begin
 if p_blocks is null or jsonb_typeof(p_blocks)<>'array' then raise exception 'VALIDATION_ERROR'; end if;
 if jsonb_array_length(p_blocks) not between 1 and 30 or octet_length(p_blocks::text)>p_max*6+5000 then raise exception 'VALIDATION_ERROR'; end if;
 for v_block in select value from jsonb_array_elements(p_blocks) loop
  if jsonb_typeof(v_block)<>'object' or not (v_block ?& array['kind','text']) then raise exception 'VALIDATION_ERROR'; end if;
  if exists(select 1 from jsonb_object_keys(v_block) k where k not in ('kind','text','language'))
  or jsonb_typeof(v_block->'kind')<>'string' or (v_block->>'kind') not in ('text','math','code') or jsonb_typeof(v_block->'text')<>'string'
  or char_length(btrim(v_block->>'text'))=0 then raise exception 'VALIDATION_ERROR'; end if;
  if v_block ? 'language' and ((v_block->>'kind')<>'code' or jsonb_typeof(v_block->'language')<>'string' or (v_block->>'language') not in ('plaintext','javascript','java','python','sql','css','xml')) then raise exception 'VALIDATION_ERROR'; end if;
  v_length:=v_length+char_length(v_block->>'text');
 end loop;
 if v_length>p_max then raise exception 'VALIDATION_ERROR'; end if;
end; $$;
create function private.normalize_answer(p_text text,p_case boolean default false) returns text language sql immutable set search_path='' as $$
 select case when p_case then btrim(regexp_replace(normalize(p_text,NFC),'\s+',' ','g')) else lower(btrim(regexp_replace(normalize(p_text,NFC),'\s+',' ','g'))) end;
$$;
create function private.validate_question(p_payload jsonb) returns void language plpgsql set search_path='' as $$
declare v_type text;v_options jsonb;v_key jsonb;v_item jsonb;v_count integer;v_keys integer;v_text text;
begin
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>100000 then raise exception 'VALIDATION_ERROR'; end if;
 if exists(select 1 from jsonb_object_keys(p_payload) k where k not in ('type','content','options','answer_key','explanation','difficulty','points','topic_id','group_id','tags'))
 or not(p_payload ?& array['type','content','options','answer_key','explanation','difficulty','points']) then raise exception 'VALIDATION_ERROR'; end if;
 v_type:=p_payload->>'type';v_options:=p_payload->'options';v_key:=p_payload->'answer_key';
 if jsonb_typeof(p_payload->'type')<>'string' or jsonb_typeof(p_payload->'difficulty')<>'string' or v_type not in ('single_choice','multiple_choice','true_false','fill_blank') or p_payload->>'difficulty' not in ('easy','medium','hard')
 or jsonb_typeof(p_payload->'points')<>'number' or (p_payload->>'points') !~ '^[0-9]+$' or (p_payload->>'points')::integer not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
 if jsonb_typeof(p_payload->'content')<>'object' or ((p_payload->'content') - 'blocks')<>'{}'::jsonb then raise exception 'VALIDATION_ERROR'; end if;
 perform private.validate_blocks(p_payload->'content'->'blocks',10000);
 -- An empty explanation is allowed; nonempty explanations use the same safe block schema.
 if p_payload->'explanation'<>'[]'::jsonb then perform private.validate_blocks(p_payload->'explanation',3000); end if;
 if jsonb_typeof(v_options)<>'array' or jsonb_typeof(v_key)<>'object' then raise exception 'VALIDATION_ERROR'; end if;
 v_count:=jsonb_array_length(v_options);
 if v_type in ('single_choice','multiple_choice') then
  if v_count<2 or v_count>(case when v_type='single_choice' then 6 else 8 end) then raise exception 'VALIDATION_ERROR'; end if;
  for v_item in select value from jsonb_array_elements(v_options) loop
   if jsonb_typeof(v_item)<>'object' or not(v_item ?& array['id','text']) or (v_item-array['id','text'])<>'{}'::jsonb
   or jsonb_typeof(v_item->'id')<>'string' or jsonb_typeof(v_item->'text')<>'string' or char_length(btrim(v_item->>'text')) not between 1 and 500 then raise exception 'VALIDATION_ERROR'; end if;
   perform (v_item->>'id')::uuid;
  end loop;
  if (select count(distinct (value->>'id')::uuid) from jsonb_array_elements(v_options))<>v_count
  or (select count(distinct btrim(value->>'text')) from jsonb_array_elements(v_options))<>v_count then raise exception 'VALIDATION_ERROR'; end if;
  if (v_key-'option_ids')<>'{}'::jsonb or not(v_key ? 'option_ids') or jsonb_typeof(v_key->'option_ids')<>'array' then raise exception 'VALIDATION_ERROR'; end if;
  v_keys:=jsonb_array_length(v_key->'option_ids');
  if (v_type='single_choice' and v_keys<>1) or (v_type='multiple_choice' and (v_keys<2 or v_keys>=v_count)) then raise exception 'VALIDATION_ERROR'; end if;
  for v_item in select value from jsonb_array_elements(v_key->'option_ids') loop
   if jsonb_typeof(v_item)<>'string' or not exists(select 1 from jsonb_array_elements(v_options) o where (o->>'id')::uuid=(v_item#>>'{}')::uuid) then raise exception 'VALIDATION_ERROR'; end if;
  end loop;
  if (select count(distinct value::uuid) from jsonb_array_elements_text(v_key->'option_ids'))<>v_keys then raise exception 'VALIDATION_ERROR'; end if;
 elsif v_type='true_false' then
  if v_count<>0 or (v_key-'value')<>'{}'::jsonb or not(v_key ? 'value') or jsonb_typeof(v_key->'value')<>'boolean' then raise exception 'VALIDATION_ERROR'; end if;
 else
  if v_count<>0 or (v_key-array['accepted','case_sensitive'])<>'{}'::jsonb or not(v_key ?& array['accepted','case_sensitive']) or jsonb_typeof(v_key->'case_sensitive')<>'boolean' or jsonb_typeof(v_key->'accepted')<>'array' then raise exception 'VALIDATION_ERROR'; end if;
  if jsonb_array_length(v_key->'accepted') not between 1 and 10 then raise exception 'VALIDATION_ERROR'; end if;
  for v_item in select value from jsonb_array_elements(v_key->'accepted') loop
   v_text:=v_item#>>'{}';
   if jsonb_typeof(v_item)<>'string' or char_length(btrim(v_text)) not between 1 and 200 then raise exception 'VALIDATION_ERROR'; end if;
  end loop;
  if (select count(distinct private.normalize_answer(value,(v_key->>'case_sensitive')::boolean)) from jsonb_array_elements_text(v_key->'accepted'))<>jsonb_array_length(v_key->'accepted') then raise exception 'VALIDATION_ERROR'; end if;
 end if;
 if p_payload ? 'tags' then
  if jsonb_typeof(p_payload->'tags')<>'array' then raise exception 'VALIDATION_ERROR'; end if;
  if jsonb_array_length(p_payload->'tags')>10 then raise exception 'VALIDATION_ERROR'; end if;
  for v_item in select value from jsonb_array_elements(p_payload->'tags') loop
   if jsonb_typeof(v_item)<>'string' or char_length(btrim(v_item#>>'{}')) not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
  end loop;
 end if;
exception when invalid_text_representation or numeric_value_out_of_range then raise exception 'VALIDATION_ERROR';
end; $$;

create function public.create_question_bank(p_subject_id uuid,p_title text,p_description text default '') returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_id uuid;
begin
 perform private.assert_subject(p_subject_id);
 if p_title is null or char_length(btrim(p_title)) not between 2 and 150 or p_description is null or char_length(p_description)>1000 then raise exception 'VALIDATION_ERROR'; end if;
 if (select count(*) from private.question_banks where owner_id=v_actor)>=50 then raise exception 'QUOTA_EXCEEDED'; end if;
 insert into private.question_banks(owner_id,subject_id,title,description) values(v_actor,p_subject_id,btrim(p_title),p_description) returning id into v_id;
 return v_id;
end; $$;
create function public.update_question_bank(p_bank_id uuid,p_title text,p_description text,p_expected_revision integer) returns integer language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_bank private.question_banks;
begin
 v_bank:=private.assert_bank(p_bank_id,v_actor);
 if p_expected_revision is distinct from v_bank.revision then raise exception 'REVISION_CONFLICT'; end if;
 if p_title is null or char_length(btrim(p_title)) not between 2 and 150 or p_description is null or char_length(p_description)>1000 then raise exception 'VALIDATION_ERROR'; end if;
 update private.question_banks set title=btrim(p_title),description=p_description,revision=revision+1,updated_at=clock_timestamp() where id=p_bank_id;
 return v_bank.revision+1;
end; $$;
create function public.list_my_question_banks(p_offset integer default 0,p_limit integer default 24,p_archived boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 or p_archived is null then raise exception 'VALIDATION_ERROR'; end if;
 return coalesce((select jsonb_agg(b order by b.created_at desc,b.id) from
 (select id,subject_id,title,description,revision,archived_at,created_at from private.question_banks where owner_id=v_actor and (archived_at is not null)=p_archived order by created_at desc,id limit p_limit offset p_offset)b),'[]'::jsonb);
end; $$;
create function public.get_my_question_bank(p_bank_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();v_bank private.question_banks;
begin
 v_bank:=private.assert_bank(p_bank_id,v_actor,false);
 return jsonb_build_object('bank',to_jsonb(v_bank),'groups',coalesce((select jsonb_agg(g order by g.title,g.id) from private.question_groups g where bank_id=p_bank_id and archived_at is null),'[]'::jsonb));
end; $$;
create function public.list_my_questions(p_bank_id uuid,p_offset integer default 0,p_limit integer default 24,p_search text default '',p_type text default null,p_difficulty text default null,p_topic_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 perform private.assert_bank(p_bank_id,v_actor,false);
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 100 or p_search is null or char_length(p_search)>100 then raise exception 'VALIDATION_ERROR'; end if;
 if p_type is not null and p_type not in ('single_choice','multiple_choice','true_false','fill_blank') or p_difficulty is not null and p_difficulty not in ('easy','medium','hard') then raise exception 'VALIDATION_ERROR'; end if;
 return coalesce((select jsonb_agg(q order by q.created_at desc,q.id) from (
 select q.id,q.bank_id,q.topic_id,q.group_id,q.type,q.content,q.options,q.tags,q.difficulty,q.points,q.revision,q.created_at,k.key as answer_key,k.explanation
 from private.questions q join private.answer_keys k on k.question_id=q.id
 where q.bank_id=p_bank_id and q.archived_at is null and (p_type is null or q.type=p_type) and (p_difficulty is null or q.difficulty=p_difficulty) and (p_topic_id is null or q.topic_id=p_topic_id)
 and strpos(lower(q.content::text),lower(p_search))>0 order by q.created_at desc,q.id limit p_limit offset p_offset)q),'[]'::jsonb);
end; $$;
create function public.save_question_group(p_bank_id uuid,p_group_id uuid,p_title text,p_blocks jsonb,p_expected_revision integer default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_id uuid:=coalesce(p_group_id,gen_random_uuid());v_revision integer;
begin
 perform private.assert_bank(p_bank_id,v_actor);
 if p_title is null or char_length(btrim(p_title)) not between 2 and 150 then raise exception 'VALIDATION_ERROR'; end if;
 perform private.validate_blocks(p_blocks,20000);
 if p_group_id is null and (select count(*) from private.question_groups where bank_id=p_bank_id)>=200 then raise exception 'QUOTA_EXCEEDED'; end if;
 if p_group_id is not null then
  select revision into v_revision from private.question_groups where id=p_group_id and bank_id=p_bank_id and archived_at is null;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_expected_revision is distinct from v_revision then raise exception 'REVISION_CONFLICT'; end if;
 end if;
 insert into private.question_groups(id,bank_id,title,passage_blocks) values(v_id,p_bank_id,btrim(p_title),p_blocks)
 on conflict(id) do update set title=excluded.title,passage_blocks=excluded.passage_blocks,revision=private.question_groups.revision+1,updated_at=clock_timestamp() returning revision into v_revision;
 return jsonb_build_object('id',v_id,'revision',v_revision);
end; $$;
create function public.save_question(p_bank_id uuid,p_question_id uuid,p_payload jsonb,p_expected_revision integer default null) returns jsonb language plpgsql security definer set search_path='' as $$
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
 elsif (select count(*) from private.questions q join private.question_banks b on b.id=q.bank_id where b.owner_id=v_actor)>=5000 then raise exception 'QUOTA_EXCEEDED'; end if;
 insert into private.questions(id,bank_id,topic_id,group_id,type,content,options,tags,difficulty,points)
 values(v_id,p_bank_id,v_topic,v_group,p_payload->>'type',p_payload->'content',p_payload->'options',array(select btrim(value) from jsonb_array_elements_text(coalesce(p_payload->'tags','[]'::jsonb))),p_payload->>'difficulty',(p_payload->>'points')::integer)
 on conflict(id) do update set topic_id=excluded.topic_id,group_id=excluded.group_id,type=excluded.type,content=excluded.content,options=excluded.options,tags=excluded.tags,difficulty=excluded.difficulty,points=excluded.points,revision=private.questions.revision+1,updated_at=clock_timestamp() returning revision into v_revision;
 insert into private.answer_keys(question_id,key,explanation) values(v_id,p_payload->'answer_key',p_payload->'explanation') on conflict(question_id) do update set key=excluded.key,explanation=excluded.explanation;
 return jsonb_build_object('id',v_id,'revision',v_revision);
exception when invalid_text_representation then raise exception 'VALIDATION_ERROR';
end; $$;
create function public.archive_question(p_question_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_bank_id uuid;
begin
 select q.bank_id into v_bank_id from private.questions q join private.question_banks b on b.id=q.bank_id where q.id=p_question_id and b.owner_id=v_actor;
 if not found then raise exception 'NOT_FOUND'; end if;
 update private.questions set archived_at=coalesce(archived_at,clock_timestamp()),revision=revision+1 where id=p_question_id;
end; $$;
create function public.archive_question_bank(p_bank_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();
begin
 perform private.assert_bank(p_bank_id,v_actor,false);
 update private.question_banks set archived_at=coalesce(archived_at,clock_timestamp()),revision=revision+1 where id=p_bank_id;
end; $$;
create function public.archive_question_group(p_group_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();
begin
 if not exists(select 1 from private.question_groups g join private.question_banks b on b.id=g.bank_id where g.id=p_group_id and b.owner_id=v_actor) then raise exception 'NOT_FOUND'; end if;
 update private.question_groups set archived_at=coalesce(archived_at,clock_timestamp()),revision=revision+1 where id=p_group_id;
end; $$;

create function private.validate_quiz_config(p_config jsonb) returns void language plpgsql set search_path='' as $$
declare v_open timestamptz;v_close timestamptz;v_subject uuid;v_key text;
begin
 if p_config is null or jsonb_typeof(p_config)<>'object' or octet_length(p_config::text)>10000 then raise exception 'VALIDATION_ERROR'; end if;
 if exists(select 1 from jsonb_object_keys(p_config) k where k not in ('title','description','subject_id','difficulty','mode','visibility','duration_seconds','max_attempts','opens_at','closes_at','review_policy','shuffle_questions','shuffle_options','passing_score','leaderboard_enabled','allow_report'))
 or not(p_config ?& array['title','description','subject_id','difficulty','mode','visibility','duration_seconds','max_attempts','opens_at','closes_at','review_policy','shuffle_questions','shuffle_options','passing_score','leaderboard_enabled','allow_report']) then raise exception 'VALIDATION_ERROR'; end if;
 foreach v_key in array array['title','description','subject_id','difficulty','mode','visibility','review_policy'] loop
  if jsonb_typeof(p_config->v_key)<>'string' then raise exception 'VALIDATION_ERROR'; end if;
 end loop;
 if char_length(btrim(p_config->>'title')) not between 2 and 150 or char_length(p_config->>'description')>2000
 or p_config->>'difficulty' not in ('easy','medium','hard') or p_config->>'mode' not in ('practice','exam') or p_config->>'visibility' not in ('private','unlisted','public') or p_config->>'review_policy' not in ('immediate','after_close','score_only') then raise exception 'VALIDATION_ERROR'; end if;
 v_subject:=(p_config->>'subject_id')::uuid;perform private.assert_subject(v_subject);
 foreach v_key in array array['shuffle_questions','shuffle_options','leaderboard_enabled','allow_report'] loop
  if jsonb_typeof(p_config->v_key)<>'boolean' then raise exception 'VALIDATION_ERROR'; end if;
 end loop;
 if jsonb_typeof(p_config->'passing_score')<>'number' or (p_config->>'passing_score')::numeric not between 0 and 10 then raise exception 'VALIDATION_ERROR'; end if;
 foreach v_key in array array['duration_seconds','max_attempts'] loop
  if p_config->v_key<>'null'::jsonb and (jsonb_typeof(p_config->v_key)<>'number' or (p_config->>v_key)!~'^[0-9]+$') then raise exception 'VALIDATION_ERROR'; end if;
 end loop;
 if (p_config->>'duration_seconds')::integer is not null and (p_config->>'duration_seconds')::integer not between 60 and 10800
 or p_config->>'mode'='exam' and p_config->>'duration_seconds' is null
 or (p_config->>'max_attempts')::integer is not null and (p_config->>'max_attempts')::integer not between 1 and 20 then raise exception 'VALIDATION_ERROR'; end if;
 foreach v_key in array array['opens_at','closes_at'] loop
  if jsonb_typeof(p_config->v_key) not in ('null','string') then raise exception 'VALIDATION_ERROR'; end if;
 end loop;
 v_open:=(p_config->>'opens_at')::timestamptz;v_close:=(p_config->>'closes_at')::timestamptz;
 if (v_open is not null and not isfinite(v_open)) or (v_close is not null and not isfinite(v_close)) or (v_open is not null and v_close is not null and v_open>=v_close)
 or (p_config->>'review_policy'='after_close' and v_close is null)
 or (p_config->>'mode'='exam' and (p_config->>'leaderboard_enabled')::boolean and v_close is null) then raise exception 'VALIDATION_ERROR'; end if;
exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then raise exception 'VALIDATION_ERROR';
end; $$;
create function public.create_quiz_draft(p_config jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_id uuid;
begin
 perform private.validate_quiz_config(p_config);
 if (select count(*) from public.quizzes where owner_id=v_actor)>=100 then raise exception 'QUOTA_EXCEEDED'; end if;
 insert into public.quizzes(owner_id) values(v_actor) returning id into v_id;
 insert into private.quiz_drafts(quiz_id,config) values(v_id,p_config);
 return v_id;
end; $$;
create function public.list_my_quizzes(p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 return coalesce((select jsonb_agg(t order by t.created_at desc,t.id) from (
 select q.id,q.lifecycle,q.current_version_id,q.created_at,d.config->>'title' as title,d.config->>'visibility' as visibility,d.revision
 from public.quizzes q join private.quiz_drafts d on d.quiz_id=q.id where q.owner_id=v_actor order by q.created_at desc,q.id limit p_limit offset p_offset)t),'[]'::jsonb);
end; $$;
create function public.get_my_quiz_editor(p_quiz_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_quiz public.quizzes;v_draft private.quiz_drafts;
begin
 v_quiz:=private.assert_quiz(p_quiz_id,v_actor,false);
 select * into v_draft from private.quiz_drafts where quiz_id=p_quiz_id;
 return jsonb_build_object('quiz',to_jsonb(v_quiz),'published_visibility',(select visibility from public.quiz_versions where id=v_quiz.current_version_id),'config',v_draft.config,'revision',v_draft.revision,
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'bank_id',q.bank_id,'content',q.content,'type',q.type,'options',q.options,'topic_id',q.topic_id,'group_id',q.group_id,'difficulty',q.difficulty,'points',q.points,'tags',to_jsonb(q.tags),'revision',q.revision,'archived',q.archived_at is not null or b.archived_at is not null or g.archived_at is not null,'answer_key',k.key,'explanation',k.explanation,'points_override',i.points_override) order by i.position)
 from private.quiz_draft_items i join private.questions q on q.id=i.question_id join private.question_banks b on b.id=q.bank_id join private.answer_keys k on k.question_id=q.id left join private.question_groups g on g.id=q.group_id where i.quiz_id=p_quiz_id),'[]'::jsonb),
 'groups',coalesce((select jsonb_agg(g) from private.question_groups g where exists(select 1 from private.quiz_draft_items i join private.questions q on q.id=i.question_id where i.quiz_id=p_quiz_id and q.group_id=g.id)),'[]'::jsonb));
end; $$;
create function public.save_quiz_draft(p_quiz_id uuid,p_config jsonb,p_items jsonb,p_expected_revision integer) returns integer language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_revision integer;v_item jsonb;v_question private.questions;v_bank private.question_banks;v_position integer:=0;v_subject uuid;
begin
 perform private.assert_quiz(p_quiz_id,v_actor);perform private.validate_quiz_config(p_config);v_subject:=(p_config->>'subject_id')::uuid;
 select revision into v_revision from private.quiz_drafts where quiz_id=p_quiz_id;
 if p_expected_revision is distinct from v_revision then raise exception 'REVISION_CONFLICT'; end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or octet_length(p_items::text)>20000 then raise exception 'VALIDATION_ERROR'; end if;
 if jsonb_array_length(p_items)>100 then raise exception 'VALIDATION_ERROR'; end if;
 delete from private.quiz_draft_items where quiz_id=p_quiz_id;
 for v_item in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(v_item)<>'object' or not(v_item ? 'question_id') or (v_item-array['question_id','points_override'])<>'{}'::jsonb then raise exception 'VALIDATION_ERROR'; end if;
  if v_item ? 'points_override' and v_item->'points_override'<>'null'::jsonb and (jsonb_typeof(v_item->'points_override')<>'number' or (v_item->>'points_override')!~'^[0-9]+$' or (v_item->>'points_override')::integer not between 1 and 100) then raise exception 'VALIDATION_ERROR'; end if;
  select * into v_question from private.questions where id=(v_item->>'question_id')::uuid;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_bank:=private.assert_bank(v_question.bank_id,v_actor);
  if v_bank.subject_id<>v_subject then raise exception 'SUBJECT_MISMATCH'; end if;
  if v_question.archived_at is not null or (v_question.group_id is not null and not exists(select 1 from private.question_groups where id=v_question.group_id and archived_at is null)) then raise exception 'SOURCE_ARCHIVED'; end if;
  v_position:=v_position+1;
  insert into private.quiz_draft_items(quiz_id,question_id,position,points_override) values(p_quiz_id,v_question.id,v_position,(v_item->>'points_override')::integer);
 end loop;
 if exists(select 1 from private.quiz_draft_items i join private.questions q on q.id=i.question_id where i.quiz_id=p_quiz_id and q.group_id is not null group by q.group_id having max(i.position)-min(i.position)+1<>count(*)) then raise exception 'GROUP_NOT_CONTIGUOUS'; end if;
 update private.quiz_drafts set config=p_config,revision=revision+1,updated_at=clock_timestamp() where quiz_id=p_quiz_id;
 return v_revision+1;
exception when invalid_text_representation or unique_violation or check_violation or numeric_value_out_of_range then raise exception 'VALIDATION_ERROR';
end; $$;

create function private.consume_authoring_rate(p_actor uuid,p_action text,p_limit integer) returns void language plpgsql security definer set search_path='' as $$
declare v_count integer;v_hour timestamptz:=date_trunc('hour',clock_timestamp());
begin
 delete from private.rate_limits where actor_id=p_actor and action=p_action and window_start<v_hour;
 insert into private.rate_limits(actor_id,action,window_start,counter) values(p_actor,p_action,v_hour,1)
 on conflict(actor_id,action,window_start) do update set counter=private.rate_limits.counter+1 returning counter into v_count;
 if v_count>p_limit then raise exception 'RATE_LIMITED'; end if;
end; $$;
create function public.publish_quiz(p_quiz_id uuid,p_expected_revision integer) returns jsonb language plpgsql security definer set search_path='' as $$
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
 perform private.consume_authoring_rate(v_actor,'publish',30);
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
create function private.reject_snapshot_mutation() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'IMMUTABLE_VERSION'; end; $$;
create trigger versions_immutable before update or delete on public.quiz_versions for each row execute function private.reject_snapshot_mutation();
create trigger version_groups_immutable before update or delete on private.quiz_version_groups for each row execute function private.reject_snapshot_mutation();
create trigger version_items_immutable before update or delete on private.quiz_version_items for each row execute function private.reject_snapshot_mutation();
create trigger version_keys_immutable before update or delete on private.quiz_version_keys for each row execute function private.reject_snapshot_mutation();
create function public.archive_quiz(p_quiz_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();
begin
 perform private.assert_quiz(p_quiz_id,v_actor,false);
 update public.quizzes set lifecycle='archived',archived_at=coalesce(archived_at,clock_timestamp()) where id=p_quiz_id;
 delete from private.quiz_access_codes where quiz_id=p_quiz_id;
 update private.quiz_access_grants set revoked_at=clock_timestamp() where quiz_id=p_quiz_id and revoked_at is null;
end; $$;

-- Pure allowlist: never construct catalog/detail from private question records.
create function private.quiz_metadata(p_version uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',q.id,'version_id',v.id,'version_no',v.version_no,'title',v.title,'description',v.description,'subject_id',v.subject_id,'subject_name',s.name,'category_id',s.category_id,'difficulty',v.difficulty,'mode',v.mode,'visibility',v.visibility,'duration_seconds',v.duration_seconds,'max_attempts',v.max_attempts,'opens_at',v.opens_at,'closes_at',v.closes_at,'review_policy',v.review_policy,'passing_score',v.passing_score,'question_count',v.question_count,'total_points',v.total_points,'published_at',v.published_at,'author_name',p.display_name)
 from public.quiz_versions v join public.quizzes q on q.id=v.quiz_id join public.subjects s on s.id=v.subject_id join public.profiles p on p.id=q.owner_id where v.id=p_version;
$$;
create function public.list_public_quizzes(p_search text default '',p_category_id uuid default null,p_subject_id uuid default null,p_topic_id uuid default null,p_difficulty text default null,p_sort text default 'newest',p_offset integer default 0,p_limit integer default 24) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if p_search is null or char_length(p_search)>100 or p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 or p_sort is null or p_sort not in ('newest','oldest','title') or p_difficulty is not null and p_difficulty not in ('easy','medium','hard') then raise exception 'VALIDATION_ERROR'; end if;
 return coalesce((select jsonb_agg(t.metadata order by t.sort_position) from (
 select private.quiz_metadata(v.id) as metadata,row_number() over(order by case when p_sort='title' then v.title end asc,case when p_sort='oldest' then v.published_at end asc,case when p_sort='newest' then v.published_at end desc,v.id) as sort_position
 from public.quizzes q join public.quiz_versions v on v.id=q.current_version_id join public.profiles p on p.id=q.owner_id join public.subjects s on s.id=v.subject_id join public.categories c on c.id=s.category_id
 where q.lifecycle='published' and q.moderation_status='visible' and p.status='active' and v.visibility='public' and s.is_active and c.is_active
 and strpos(lower(v.title||' '||v.description),lower(p_search))>0 and (p_category_id is null or s.category_id=p_category_id) and (p_subject_id is null or s.id=p_subject_id) and (p_difficulty is null or v.difficulty=p_difficulty)
 and (p_topic_id is null or exists(select 1 from private.quiz_version_items i where i.version_id=v.id and i.topic_id=p_topic_id and public.is_topic_visible(i.topic_id)))
 order by sort_position limit p_limit offset p_offset)t),'[]'::jsonb);
end; $$;
create function public.get_quiz_detail(p_quiz_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_quiz public.quizzes;v_version public.quiz_versions;v_allowed boolean;
begin
 select * into v_quiz from public.quizzes where id=p_quiz_id and lifecycle='published' and moderation_status='visible';
 if not found then raise exception 'NOT_FOUND'; end if;
 select * into v_version from public.quiz_versions where id=v_quiz.current_version_id;
 if not exists(select 1 from public.profiles where id=v_quiz.owner_id and status='active')
 or not exists(select 1 from public.subjects s join public.categories c on c.id=s.category_id where s.id=v_version.subject_id and s.is_active and c.is_active) then raise exception 'NOT_FOUND'; end if;
 v_allowed:=v_version.visibility='public' or (v_quiz.owner_id=auth.uid() and exists(select 1 from public.profiles where id=auth.uid() and status='active')) or (v_version.visibility='unlisted' and exists(select 1 from public.profiles where id=auth.uid() and status='active') and exists(select 1 from private.quiz_access_grants where quiz_id=p_quiz_id and user_id=auth.uid() and revoked_at is null and (expires_at is null or expires_at>now())));
 if not coalesce(v_allowed,false) then raise exception 'NOT_FOUND'; end if;
 return private.quiz_metadata(v_version.id)||jsonb_build_object('allowed',true,'attempt_available',false);
end; $$;

create function public.rotate_quiz_code(p_quiz_id uuid,p_expires_at timestamptz default null) returns text language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_quiz public.quizzes;v_code text;v_hash text;v_try integer;
begin
 v_quiz:=private.assert_quiz(p_quiz_id,v_actor);
 if v_quiz.lifecycle<>'published' or not exists(select 1 from public.quiz_versions where id=v_quiz.current_version_id and visibility='unlisted') then raise exception 'QUIZ_NOT_UNLISTED'; end if;
 if p_expires_at is not null and (not isfinite(p_expires_at) or p_expires_at<=clock_timestamp()) then raise exception 'VALIDATION_ERROR'; end if;
 perform private.consume_authoring_rate(v_actor,'rotate_code',30);
 for v_try in 1..5 loop
  -- gen_random_uuid is a CSPRNG UUID; 32 characters in the RFC4648 base32 alphabet, 122 random bits.
  v_code:=translate(replace(gen_random_uuid()::text,'-',''),'0123456789abcdef','ABCDEFGHIJKLMNOP');
  v_hash:=encode(sha256(convert_to(v_code,'UTF8')),'hex');
  begin
   insert into private.quiz_access_codes(quiz_id,code_hash,expires_at) values(p_quiz_id,v_hash,p_expires_at)
   on conflict(quiz_id) do update set code_hash=excluded.code_hash,expires_at=excluded.expires_at,created_at=clock_timestamp();
   update private.quiz_access_grants set revoked_at=clock_timestamp() where quiz_id=p_quiz_id and revoked_at is null;
   return v_code;
  exception when unique_violation then null;
  end;
 end loop;
 raise exception 'CODE_GENERATION_FAILED';
end; $$;
create function public.redeem_quiz_code(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.creator_actor();v_now timestamptz:=clock_timestamp();v_minute timestamptz;v_hour timestamptz;v_code private.quiz_access_codes;v_id uuid;v_input text;
begin
 v_minute:=date_trunc('minute',v_now);v_hour:=date_trunc('hour',v_now);
 -- Bound retained windows for this actor; failures return envelopes so counters commit.
 delete from private.rate_limits where actor_id=v_actor and action in ('redeem_minute','redeem_hour') and window_start<v_hour-interval '1 hour';
 if exists(select 1 from private.rate_limits where actor_id=v_actor and ((action='redeem_minute' and window_start=v_minute and counter>=5) or (action='redeem_hour' and window_start=v_hour and counter>=30))) then return jsonb_build_object('ok',false,'error','RATE_LIMITED'); end if;
 v_input:=upper(btrim(coalesce(p_code,'')));
 if char_length(v_input)<=100 then
  select q.id into v_id from private.quiz_access_codes c join public.quizzes q on q.id=c.quiz_id join public.quiz_versions v on v.id=q.current_version_id join public.profiles p on p.id=q.owner_id join public.subjects s on s.id=v.subject_id join public.categories cat on cat.id=s.category_id
  where c.code_hash=encode(sha256(convert_to(v_input,'UTF8')),'hex') and (c.expires_at is null or c.expires_at>v_now) and q.lifecycle='published' and q.moderation_status='visible' and v.visibility='unlisted' and p.status='active' and s.is_active and cat.is_active for update of q;
 end if;
 if v_id is null then
  insert into private.rate_limits(actor_id,action,window_start,counter) values(v_actor,'redeem_minute',v_minute,1),(v_actor,'redeem_hour',v_hour,1) on conflict(actor_id,action,window_start) do update set counter=private.rate_limits.counter+1;
  return jsonb_build_object('ok',false,'error','INVALID_OR_EXPIRED_CODE');
 end if;
 -- Recheck after the quiz row lock in case a rotation/publication committed while waiting.
 select * into v_code from private.quiz_access_codes where quiz_id=v_id and code_hash=encode(sha256(convert_to(v_input,'UTF8')),'hex') and (expires_at is null or expires_at>clock_timestamp());
 if not found then
  insert into private.rate_limits(actor_id,action,window_start,counter) values(v_actor,'redeem_minute',v_minute,1),(v_actor,'redeem_hour',v_hour,1) on conflict(actor_id,action,window_start) do update set counter=private.rate_limits.counter+1;
  return jsonb_build_object('ok',false,'error','INVALID_OR_EXPIRED_CODE');
 end if;
 insert into private.quiz_access_grants(quiz_id,user_id,expires_at) values(v_id,v_actor,v_code.expires_at)
 on conflict(quiz_id,user_id) do update set expires_at=excluded.expires_at,revoked_at=null,granted_at=clock_timestamp();
 return jsonb_build_object('ok',true,'quiz_id',v_id);
end; $$;

revoke all on all functions in schema private from public,anon,authenticated;
revoke all on function public.create_question_bank(uuid,text,text) from public,anon,authenticated;
grant execute on function public.create_question_bank(uuid,text,text) to authenticated;
revoke all on function public.update_question_bank(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.update_question_bank(uuid,text,text,integer) to authenticated;
revoke all on function public.list_my_question_banks(integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.list_my_question_banks(integer,integer,boolean) to authenticated;
revoke all on function public.get_my_question_bank(uuid) from public,anon,authenticated;
grant execute on function public.get_my_question_bank(uuid) to authenticated;
revoke all on function public.list_my_questions(uuid,integer,integer,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.list_my_questions(uuid,integer,integer,text,text,text,uuid) to authenticated;
revoke all on function public.save_question_group(uuid,uuid,text,jsonb,integer) from public,anon,authenticated;
grant execute on function public.save_question_group(uuid,uuid,text,jsonb,integer) to authenticated;
revoke all on function public.save_question(uuid,uuid,jsonb,integer) from public,anon,authenticated;
grant execute on function public.save_question(uuid,uuid,jsonb,integer) to authenticated;
revoke all on function public.archive_question(uuid) from public,anon,authenticated;
grant execute on function public.archive_question(uuid) to authenticated;
revoke all on function public.archive_question_bank(uuid) from public,anon,authenticated;
grant execute on function public.archive_question_bank(uuid) to authenticated;
revoke all on function public.archive_question_group(uuid) from public,anon,authenticated;
grant execute on function public.archive_question_group(uuid) to authenticated;
revoke all on function public.create_quiz_draft(jsonb) from public,anon,authenticated;
grant execute on function public.create_quiz_draft(jsonb) to authenticated;
revoke all on function public.list_my_quizzes(integer,integer) from public,anon,authenticated;
grant execute on function public.list_my_quizzes(integer,integer) to authenticated;
revoke all on function public.get_my_quiz_editor(uuid) from public,anon,authenticated;
grant execute on function public.get_my_quiz_editor(uuid) to authenticated;
revoke all on function public.save_quiz_draft(uuid,jsonb,jsonb,integer) from public,anon,authenticated;
grant execute on function public.save_quiz_draft(uuid,jsonb,jsonb,integer) to authenticated;
revoke all on function public.publish_quiz(uuid,integer) from public,anon,authenticated;
grant execute on function public.publish_quiz(uuid,integer) to authenticated;
revoke all on function public.archive_quiz(uuid) from public,anon,authenticated;
grant execute on function public.archive_quiz(uuid) to authenticated;
revoke all on function public.rotate_quiz_code(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.rotate_quiz_code(uuid,timestamptz) to authenticated;
revoke all on function public.redeem_quiz_code(text) from public,anon,authenticated;
grant execute on function public.redeem_quiz_code(text) to authenticated;
revoke all on function public.list_public_quizzes(text,uuid,uuid,uuid,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.list_public_quizzes(text,uuid,uuid,uuid,text,text,integer,integer) to authenticated;
revoke all on function public.get_quiz_detail(uuid) from public,anon,authenticated;
grant execute on function public.get_quiz_detail(uuid) to authenticated;
grant execute on function public.list_public_quizzes(text,uuid,uuid,uuid,text,text,integer,integer) to anon;
grant execute on function public.get_quiz_detail(uuid) to anon;
