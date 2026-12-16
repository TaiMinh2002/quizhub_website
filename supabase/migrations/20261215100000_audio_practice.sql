-- Listening media belongs to the published group, not the mutable source bank.
create table private.listening_audio (
  group_id uuid primary key references private.quiz_version_groups(id),
  object_name text not null unique check (object_name ~ '^pilot/[a-z0-9-]+[.]m4a$'),
  transcript text not null check (char_length(transcript) between 1 and 10000)
);
alter table private.listening_audio enable row level security;
revoke all on private.listening_audio from public, anon, authenticated;

create or replace function private.attempt_payload(p_id uuid)
returns jsonb language sql security definer set search_path='' as $$
  select b.payload || jsonb_build_object('assignment_id', qa.assignment_id, 'class_id', a.class_id)
    || case when not exists (
      select 1 from private.listening_audio m join private.quiz_version_groups g on g.id=m.group_id
      where g.version_id=qa.version_id
    ) then '{}'::jsonb else jsonb_build_object('groups', (
      select coalesce(jsonb_agg(
        x.group_data || case when m.group_id is null then '{}'::jsonb else
          jsonb_build_object('audio_path', m.object_name) ||
          case when qa.status<>'in_progress' then jsonb_build_object('transcript', m.transcript)
               else '{}'::jsonb end
        end order by x.position
      ), '[]'::jsonb)
      from jsonb_array_elements(b.payload->'groups') with ordinality x(group_data,position)
      left join private.listening_audio m on m.group_id=(x.group_data->>'id')::uuid
    )) end
  from private.quiz_attempts qa
  left join private.assignments a on a.id=qa.assignment_id
  cross join lateral (select private.base_attempt_payload(qa.id) as payload) b
  where qa.id=p_id;
$$;

-- A speaking set has real tasks and reference answers, but no objective points.
alter table public.quiz_versions drop constraint quiz_versions_total_points_check;
alter table public.quiz_versions add constraint quiz_versions_total_points_check
  check (case when mode='speaking_practice' then total_points=0 else total_points>0 end);

create table private.speaking_tasks (
  version_item_id uuid primary key references private.quiz_version_items(id),
  part integer not null check (part between 1 and 3),
  prep_seconds integer not null check (prep_seconds between 0 and 60),
  response_seconds integer not null check (response_seconds between 15 and 120),
  prompt_audio text not null unique check (prompt_audio ~ '^pilot/[a-z0-9-]+[.]m4a$'),
  sample_answer text not null check (char_length(sample_answer) between 20 and 4000),
  guidance text not null check (char_length(guidance) between 20 and 2000)
);
alter table private.speaking_tasks enable row level security;
revoke all on private.speaking_tasks from public, anon, authenticated;

create function private.reject_speaking_objective_attempt() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.quiz_versions where id=new.version_id and mode='speaking_practice') then
    raise exception 'SPEAKING_PRACTICE_ONLY';
  end if;
  return new;
end;
$$;
create trigger reject_speaking_objective_attempt before insert on private.quiz_attempts
for each row execute function private.reject_speaking_objective_attempt();

create function private.reject_speaking_assignment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.quiz_versions where id=new.quiz_version_id and mode='speaking_practice') then
    raise exception 'SPEAKING_PRACTICE_ONLY';
  end if;
  return new;
end;
$$;
create trigger reject_speaking_assignment before insert or update of quiz_version_id on private.assignments
for each row execute function private.reject_speaking_assignment();

create function private.is_current_public_speaking_version(p_version uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.quiz_versions v
    join public.quizzes q on q.current_version_id=v.id
    join public.profiles owner_profile on owner_profile.id=q.owner_id and owner_profile.status='active'
    join public.subjects s on s.id=v.subject_id and s.is_active
    join public.categories c on c.id=s.category_id and c.is_active
    where v.id=p_version and q.lifecycle='published' and q.moderation_status='visible'
      and v.visibility='public' and v.mode='speaking_practice'
      and (v.opens_at is null or v.opens_at<=now()) and (v.closes_at is null or v.closes_at>now())
  );
$$;

-- Recording paths are limited to one object per published task and account.
create function private.owns_speaking_path(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and split_part(p_name,'/',1)=auth.uid()::text
    and exists(select 1 from public.profiles where id=auth.uid() and status='active');
$$;
create function private.may_write_speaking_path(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select private.owns_speaking_path(p_name) and exists (
    select 1 from private.quiz_version_items i join private.speaking_tasks t on t.version_item_id=i.id
    where i.version_id::text=split_part(p_name,'/',2)
      and p_name=auth.uid()::text||'/'||i.version_id::text||'/'||i.position::text
      and private.is_current_public_speaking_version(i.version_id)
  );
$$;
revoke all on function private.reject_speaking_objective_attempt(), private.reject_speaking_assignment(),
  private.is_current_public_speaking_version(uuid), private.owns_speaking_path(text),
  private.may_write_speaking_path(text) from public, anon, authenticated;
grant execute on function private.owns_speaking_path(text), private.may_write_speaking_path(text) to authenticated;

-- PGlite has no Storage extension. Hosted Storage policies are installed when the schema is present.
do $$
begin
  if to_regclass('storage.objects') is null then return; end if;
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
    ('quiz-listening','quiz-listening',true,3000000,array['audio/mp4']),
    ('quiz-speaking','quiz-speaking',false,4000000,array['audio/webm','audio/mp4','audio/ogg']);
  create policy quiz_speaking_read on storage.objects for select to authenticated
    using (bucket_id='quiz-speaking' and private.owns_speaking_path(name));
  create policy quiz_speaking_upload on storage.objects for insert to authenticated
    with check (bucket_id='quiz-speaking' and private.may_write_speaking_path(name));
  create policy quiz_speaking_replace on storage.objects for update to authenticated
    using (bucket_id='quiz-speaking' and private.may_write_speaking_path(name))
    with check (bucket_id='quiz-speaking' and private.may_write_speaking_path(name));
  create policy quiz_speaking_delete on storage.objects for delete to authenticated
    using (bucket_id='quiz-speaking' and private.owns_speaking_path(name));
end;
$$;

create function public.get_speaking_practice(p_quiz_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_version public.quiz_versions;
        v_recorded integer[]:='{}'; v_can_review boolean;
begin
  select v.* into v_version from public.quizzes q
    join public.quiz_versions v on v.id=q.current_version_id
    where q.id=p_quiz_id and private.is_current_public_speaking_version(v.id);
  if not found then raise exception 'NOT_FOUND'; end if;
  if to_regclass('storage.objects') is not null then
    select coalesce(array_agg(i.position), '{}') into v_recorded
    from private.quiz_version_items i join private.speaking_tasks t on t.version_item_id=i.id
    join storage.objects o on o.bucket_id='quiz-speaking'
      and o.name=v_actor::text||'/'||v_version.id::text||'/'||i.position::text
    where i.version_id=v_version.id;
  end if;
  v_can_review:=cardinality(v_recorded)=v_version.question_count;
  return jsonb_build_object(
    'title',v_version.title,'version_id',v_version.id,'review_available',v_can_review,
    'tasks',(
      select jsonb_agg(jsonb_build_object(
        'position', i.position,'part',t.part,'prep_seconds',t.prep_seconds,
        'response_seconds',t.response_seconds,'prompt', i.content_snapshot->'blocks'->0->>'text',
        'prompt_audio',t.prompt_audio,'recorded',i.position=any(v_recorded)
      ) || case when v_can_review then jsonb_build_object(
        'sample_answer',t.sample_answer,'guidance',t.guidance) else '{}'::jsonb end
      order by i.position)
      from private.quiz_version_items i join private.speaking_tasks t on t.version_item_id=i.id
      where i.version_id=v_version.id
    )
  );
end;
$$;
revoke all on function public.get_speaking_practice(uuid) from public, anon, authenticated;
grant execute on function public.get_speaking_practice(uuid) to authenticated;
