create table private.author_media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  kind text not null check(kind in ('image','audio')),
  mime text not null check(mime in ('image/png','image/jpeg','image/webp','audio/mpeg','audio/mp4','audio/ogg')),
  bytes integer not null check(bytes>0 and bytes<=2000000),
  state text not null default 'reserved' check(state in ('reserved','ready','deleting')),
  created_at timestamptz not null default clock_timestamp(),
  request_id uuid not null,
  unique(owner_id,request_id)
);
create index author_media_by_owner on private.author_media(owner_id,created_at);
create table private.question_media_links (
  question_id uuid not null references private.questions(id) on delete cascade,
  asset_id uuid not null references private.author_media(id),
  primary key(question_id,asset_id)
);
create index question_media_by_asset on private.question_media_links(asset_id,question_id);
create table private.version_media_links (
  version_item_id uuid not null references private.quiz_version_items(id) on delete cascade,
  asset_id uuid not null references private.author_media(id),
  primary key(version_item_id,asset_id)
);
create index version_media_by_asset on private.version_media_links(asset_id,version_item_id);
alter table private.author_media enable row level security;
alter table private.question_media_links enable row level security;
alter table private.version_media_links enable row level security;
revoke all on private.author_media,private.question_media_links,private.version_media_links from public,anon,authenticated;

create function public.reserve_question_media(p_kind text,p_mime text,p_bytes integer,p_request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_asset private.author_media;
begin
  if to_regclass('storage.objects') is null then raise exception 'MEDIA_UNAVAILABLE'; end if;
  if p_kind is null or p_mime is null or p_bytes is null or p_request_id is null or not (
    (p_kind='image' and p_mime in ('image/png','image/jpeg','image/webp') and p_bytes between 1 and 500000)
    or (p_kind='audio' and p_mime in ('audio/mpeg','audio/mp4','audio/ogg') and p_bytes between 1 and 2000000)
  ) then raise exception 'VALIDATION_ERROR'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('author-media-quota',0));
  select * into v_asset from private.author_media where owner_id=v_actor and request_id=p_request_id;
  if found then
    if (v_asset.kind,v_asset.mime,v_asset.bytes) is distinct from (p_kind,p_mime,p_bytes)
    then raise exception 'REQUEST_ID_REUSED'; end if;
    if v_asset.state='deleting' or (v_asset.state='reserved' and v_asset.created_at<clock_timestamp()-interval '30 minutes')
    then raise exception 'MEDIA_RESERVATION_EXPIRED'; end if;
    return v_asset.id;
  end if;
  if (select coalesce(sum(bytes),0) from private.author_media)+p_bytes>150000000
    or (select coalesce(sum(bytes),0) from private.author_media where owner_id=v_actor)+p_bytes>20000000
    or (select count(*) from private.author_media where owner_id=v_actor)>=100
  then raise exception 'QUOTA_EXCEEDED'; end if;
  insert into private.author_media(owner_id,kind,mime,bytes,request_id)
    values(v_actor,p_kind,p_mime,p_bytes,p_request_id) returning * into v_asset;
  return v_asset.id;
end;
$$;
create function public.can_upload_question_media(p_name text,p_metadata jsonb)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.author_media a
    join public.profiles p on p.id=a.owner_id and p.status='active'
    where a.id::text=p_name and a.owner_id=auth.uid() and a.state='reserved'
      and a.created_at>statement_timestamp()-interval '30 minutes'
      and p_metadata->>'size'=a.bytes::text and p_metadata->>'mimetype'=a.mime);
$$;
create function public.complete_question_media(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_asset private.author_media;
begin
  select * into v_asset from private.author_media where id=p_id and owner_id=v_actor for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_asset.state='ready' then return; end if;
  if v_asset.state<>'reserved' or not exists(select 1 from storage.objects
    where bucket_id='quiz-author-media' and name=p_id::text and metadata->>'size'=v_asset.bytes::text
      and metadata->>'mimetype'=v_asset.mime)
  then raise exception 'MEDIA_UPLOAD_REQUIRED'; end if;
  update private.author_media set state='ready' where id=p_id;
end;
$$;
create function public.can_read_question_media(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.author_media m
    join public.profiles p on p.id=auth.uid() and p.status='active'
    where m.id::text=p_name and m.state='ready' and (
      m.owner_id=p.id or exists(
        select 1 from private.version_media_links x
        join private.attempt_items i on i.version_item_id=x.version_item_id
        join private.quiz_attempts a on a.id=i.attempt_id
        join public.quiz_versions v on v.id=a.version_id
        join public.quizzes q on q.id=a.quiz_id and q.moderation_status='visible'
        where x.asset_id=m.id and a.user_id=p.id and (
          (a.status='in_progress' and (a.deadline_at is null or a.deadline_at>statement_timestamp())
            and not private.attempt_blocked(a))
          or (a.status<>'in_progress' and (v.review_policy='immediate' or
            (v.review_policy='after_close' and a.review_release_at<=statement_timestamp())))
        )
      ) or exists(
         select 1 from private.version_media_links x
         join private.quiz_version_items i on i.id=x.version_item_id
         join private.live_rooms r on r.version_id=i.version_id and r.position=i.position
         where x.asset_id=m.id and r.phase='question' and r.deadline>statement_timestamp()
           and public.can_read_live_signal(r.id)
      ) or exists(
        select 1 from private.version_media_links x
        join private.attempt_items i on i.version_item_id=x.version_item_id
        join private.quiz_attempts a on a.id=i.attempt_id and a.status='submitted'
        join private.assignments task on task.id=a.assignment_id
        join private.classes c on c.id=task.class_id and c.teacher_id=p.id
        join public.quizzes q on q.id=a.quiz_id and q.moderation_status='visible'
        where x.asset_id=m.id and p.role='teacher'
      )
    )
  );
$$;
create function public.can_delete_question_media(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.author_media a
    join public.profiles p on p.id=a.owner_id and p.status='active'
    where a.id::text=p_name and a.owner_id=auth.uid() and a.state='deleting');
$$;
create function public.list_question_media()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid:=private.require_active();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'kind',a.kind,'bytes',a.bytes,
    'state',a.state,'created_at',a.created_at,'referenced',exists(select 1 from private.question_media_links q where q.asset_id=a.id)
      or exists(select 1 from private.version_media_links v where v.asset_id=a.id)) order by a.created_at desc,a.id)
    from private.author_media a where a.owner_id=v_actor),'[]'::jsonb);
end;
$$;
create function public.delete_question_media(p_id uuid,p_finalize boolean default false)
returns void language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=private.require_active(); v_asset private.author_media;
begin
  select * into v_asset from private.author_media where id=p_id and owner_id=v_actor for update;
  if not found then
    if p_finalize is true then return; end if;
    raise exception 'NOT_FOUND';
  end if;
  if exists(select 1 from private.question_media_links where asset_id=p_id)
    or exists(select 1 from private.version_media_links where asset_id=p_id)
  then raise exception 'MEDIA_IN_USE'; end if;
  if p_finalize is true then
    if v_asset.state<>'deleting' or exists(select 1 from storage.objects where bucket_id='quiz-author-media' and name=p_id::text)
    then raise exception 'MEDIA_IN_USE'; end if;
    delete from private.author_media where id=p_id;
  else
    -- Do not race with an upload still accepted by Storage's INSERT policy.
    if v_asset.state='reserved' and v_asset.created_at>=clock_timestamp()-interval '30 minutes' and
      not exists(select 1 from storage.objects where bucket_id='quiz-author-media' and name=p_id::text)
    then raise exception 'MEDIA_WAIT_UPLOAD'; end if;
    update private.author_media set state='deleting' where id=p_id;
  end if;
end;
$$;

alter function private.validate_question(jsonb) rename to validate_question_without_media;
create function private.validate_question(p_payload jsonb) returns void language plpgsql set search_path='' as $$
declare v_content jsonb:=p_payload->'content'; v_rewritten jsonb;
begin
  if jsonb_typeof(v_content->'blocks')='array' and exists(select 1 from jsonb_array_elements(v_content->'blocks') b where b->>'kind' in ('image','audio')) then
    if octet_length(p_payload::text)>100000 or exists(select 1 from jsonb_array_elements(v_content->'blocks') b
      where b->>'kind' in ('image','audio') and (
        (b-array['kind','text','asset_id'])<>'{}'::jsonb or jsonb_typeof(b->'text') is distinct from 'string'
        or char_length(btrim(b->>'text')) not between 1 and 300 or coalesce(b->>'asset_id','') !~ '^[0-9a-f-]{36}$'
      ))
    then raise exception 'VALIDATION_ERROR'; end if;
    if (select count(*) from jsonb_array_elements(v_content->'blocks') b where b->>'kind' in ('image','audio'))>4
    then raise exception 'VALIDATION_ERROR'; end if;
    select jsonb_agg(case when b->>'kind' in ('image','audio') then jsonb_build_object('kind','text','text',b->>'text') else b end order by n)
      into v_rewritten from jsonb_array_elements(v_content->'blocks') with ordinality x(b,n);
    p_payload:=jsonb_set(p_payload,'{content,blocks}',v_rewritten);
  end if;
  perform private.validate_question_without_media(p_payload);
end;
$$;

create function private.sync_question_media() returns trigger language plpgsql security definer set search_path='' as $$
declare v_creator uuid; v_asset record;
begin
  delete from private.question_media_links where question_id=new.id;
  select owner_id into strict v_creator from private.question_banks where id=new.bank_id;
  for v_asset in select distinct (b->>'asset_id')::uuid as id,b->>'kind' as kind
    from jsonb_array_elements(new.content->'blocks') b where b->>'kind' in ('image','audio') order by 1,2
  loop
    perform 1 from private.author_media a where a.id=v_asset.id and a.owner_id=v_creator and a.kind=v_asset.kind and a.state='ready' for share;
    if not found then raise exception 'MEDIA_UPLOAD_REQUIRED'; end if;
    insert into private.question_media_links values(new.id,v_asset.id) on conflict do nothing;
  end loop;
  return new;
end;
$$;
create trigger sync_question_media after insert or update of content on private.questions
for each row execute function private.sync_question_media();
create function private.snapshot_question_media() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into private.version_media_links(version_item_id,asset_id)
    select new.id,q.asset_id from private.question_media_links q where q.question_id=new.source_question_id;
  return new;
end;
$$;
create trigger snapshot_question_media after insert on private.quiz_version_items
for each row execute function private.snapshot_question_media();

do $$ begin
  if to_regclass('storage.objects') is null then return; end if;
  if to_regprocedure('storage.allow_only_operation(text)') is null then
    raise exception 'Storage operation helpers required for bounded author-media access';
  end if;
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
    values('quiz-author-media','quiz-author-media',false,2000000,
      array['image/png','image/jpeg','image/webp','audio/mpeg','audio/mp4','audio/ogg']);
  create policy author_media_upload on storage.objects for insert to authenticated
    with check (bucket_id='quiz-author-media' and public.can_upload_question_media(name,metadata));
  create policy author_media_read on storage.objects for select to authenticated
    using (bucket_id='quiz-author-media' and (
      (storage.allow_only_operation('object.get_authenticated') and public.can_read_question_media(name))
      or public.can_delete_question_media(name)
    ));
  create policy author_media_delete on storage.objects for delete to authenticated
    using (bucket_id='quiz-author-media' and public.can_delete_question_media(name));
end $$;

revoke all on function private.validate_question(jsonb),private.sync_question_media(),private.snapshot_question_media()
from public,anon,authenticated;
revoke all on function public.reserve_question_media(text,text,integer,uuid),public.can_upload_question_media(text,jsonb),
  public.complete_question_media(uuid),public.can_read_question_media(text),public.can_delete_question_media(text),
  public.list_question_media(),public.delete_question_media(uuid,boolean) from public,anon,authenticated;
grant execute on function public.reserve_question_media(text,text,integer,uuid),public.can_upload_question_media(text,jsonb),
  public.complete_question_media(uuid),public.can_read_question_media(text),public.can_delete_question_media(text),
  public.list_question_media(),public.delete_question_media(uuid,boolean) to authenticated;
