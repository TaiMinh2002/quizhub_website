-- Phase 1. Apply after private_boundary. No remote execution in this task.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(btrim(display_name)) between 2 and 50),
 role text not null default 'member' check (role in ('member','teacher','moderator','admin')),
 status text not null default 'active' check (status in ('active','suspended')),
 leaderboard_opt_in boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.categories (
 id uuid primary key default gen_random_uuid(), name text not null check (char_length(btrim(name)) between 2 and 100),
 slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
 description text not null default '' check (char_length(description) <= 1000),
 icon_key text not null default 'book' check (icon_key in ('book','languages','code','flask','globe','calculator')),
 sort_order integer not null default 0, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.subjects (
 id uuid primary key default gen_random_uuid(), category_id uuid not null references public.categories(id),
 name text not null check (char_length(btrim(name)) between 2 and 100),
 slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
 description text not null default '' check (char_length(description) <= 1000),
 sort_order integer not null default 0, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.topics (
 id uuid primary key default gen_random_uuid(), subject_id uuid not null references public.subjects(id),
 parent_id uuid references public.topics(id), name text not null check (char_length(btrim(name)) between 2 and 100),
 slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
 is_active boolean not null default true, unique(subject_id,slug),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index subjects_category_idx on public.subjects(category_id);
create index topics_subject_idx on public.topics(subject_id);
create index topics_parent_idx on public.topics(parent_id);
create table private.audit_logs (
 id uuid primary key default gen_random_uuid(), actor_id uuid references auth.users(id) on delete set null,
 action text not null, target_type text not null, target_id uuid not null,
 metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
create index audit_logs_created_idx on private.audit_logs(created_at desc, id);
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table private.audit_logs enable row level security;
revoke all on public.profiles, public.categories, public.subjects, public.topics from public, anon, authenticated;
revoke all on private.audit_logs from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.categories, public.subjects, public.topics to anon, authenticated;
create policy profile_self on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy active_categories on public.categories for select to anon, authenticated using (is_active);
create policy active_subjects on public.subjects for select to anon, authenticated using (
 is_active and exists (select 1 from public.categories c where c.id = category_id and c.is_active)
);
-- This boolean-only helper avoids recursive topic RLS; no private data is returned.
create function public.is_topic_visible(p_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
 with recursive ancestors as (
   select t.id,t.parent_id,t.subject_id,t.is_active from public.topics t where t.id=p_id
   union
   select t.id,t.parent_id,t.subject_id,t.is_active from public.topics t join ancestors a on t.id=a.parent_id
 )
 select exists(select 1 from ancestors) and not exists(select 1 from ancestors where not is_active)
 and exists(select 1 from public.topics t join public.subjects s on s.id=t.subject_id join public.categories c on c.id=s.category_id where t.id=p_id and s.is_active and c.is_active);
$$;
revoke all on function public.is_topic_visible(uuid) from public, anon, authenticated;
grant execute on function public.is_topic_visible(uuid) to anon, authenticated;
create policy active_topics on public.topics for select to anon, authenticated using (public.is_topic_visible(id));

create function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end; $$;
create trigger profiles_touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger categories_touch before update on public.categories for each row execute function private.touch_updated_at();
create trigger subjects_touch before update on public.subjects for each row execute function private.touch_updated_at();
create trigger topics_touch before update on public.topics for each row execute function private.touch_updated_at();

create function private.bootstrap_profile() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
 v_name := left(btrim(coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name','Thành viên')),50);
 if char_length(v_name)<2 then v_name := 'Thành viên'; end if;
 insert into public.profiles(id,display_name) values(new.id,v_name);
 return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.bootstrap_profile();
-- Existing accounts receive only default member/active, never metadata roles.
insert into public.profiles(id,display_name)
select id,'Thành viên' from auth.users on conflict(id) do nothing;

create function private.require_active(p_admin boolean default false) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_profile public.profiles;
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_profile from public.profiles where id=auth.uid();
 if not found then raise exception 'PROFILE_MISSING'; end if;
 if v_profile.status <> 'active' then raise exception 'ACCOUNT_SUSPENDED'; end if;
 if p_admin and v_profile.role <> 'admin' then raise exception 'FORBIDDEN'; end if;
 return v_profile.id;
end; $$;
create function public.get_my_profile() returns public.profiles language plpgsql security definer set search_path = '' as $$
declare v_profile public.profiles;
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_profile from public.profiles where id=auth.uid();
 if not found then raise exception 'PROFILE_MISSING'; end if;
 return v_profile;
end; $$;
create function public.update_my_profile(p_display_name text,p_leaderboard_opt_in boolean) returns public.profiles language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_result public.profiles;
begin
 v_id := private.require_active();
 if p_display_name is null or char_length(btrim(p_display_name)) not between 2 and 50 or p_leaderboard_opt_in is null then raise exception 'VALIDATION_ERROR'; end if;
 update public.profiles set display_name=btrim(p_display_name),leaderboard_opt_in=p_leaderboard_opt_in where id=v_id returning * into v_result;
 return v_result;
end; $$;

-- All role/status changes take the same transaction lock BEFORE rechecking actor rights.
create function private.set_user_access(p_user_id uuid,p_value text,p_kind text) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; v_target public.profiles;
begin
 perform pg_catalog.pg_advisory_xact_lock(12012026,1);
 v_actor := private.require_active(true);
 if (p_kind='role' and (p_value is null or p_value not in ('member','teacher','moderator','admin')))
 or (p_kind='status' and (p_value is null or p_value not in ('active','suspended'))) then raise exception 'VALIDATION_ERROR'; end if;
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
create function public.admin_set_user_role(p_user_id uuid,p_role text) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.set_user_access(p_user_id,p_role,'role'); end; $$;
create function public.admin_set_user_status(p_user_id uuid,p_status text) returns void language plpgsql security definer set search_path = '' as $$
begin perform private.set_user_access(p_user_id,p_status,'status'); end; $$;
create function public.admin_list_users(p_offset integer default 0,p_limit integer default 25,p_search text default '') returns setof public.profiles language plpgsql security definer set search_path = '' as $$
begin
 perform private.require_active(true);
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 or p_search is null or char_length(p_search)>100 then raise exception 'VALIDATION_ERROR'; end if;
 return query select * from public.profiles where strpos(lower(display_name),lower(p_search))>0 order by created_at desc,id limit p_limit offset p_offset;
end; $$;
create function public.list_audit_logs(p_offset integer default 0,p_limit integer default 25) returns table(id uuid,actor_id uuid,action text,target_type text,target_id uuid,metadata jsonb,created_at timestamptz) language plpgsql security definer set search_path = '' as $$
begin
 perform private.require_active(true);
 if p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 50 then raise exception 'VALIDATION_ERROR'; end if;
 return query select a.id,a.actor_id,a.action,a.target_type,a.target_id,a.metadata,a.created_at from private.audit_logs a order by a.created_at desc,a.id limit p_limit offset p_offset;
end; $$;

create function private.validate_topic() returns trigger language plpgsql set search_path = '' as $$
declare v_cursor uuid; v_subject uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(12012026,2);
 v_cursor := new.parent_id;
 while v_cursor is not null loop
   if v_cursor=new.id then raise exception 'TOPIC_CYCLE'; end if;
   select subject_id,parent_id into v_subject,v_cursor from public.topics where id=v_cursor;
   if not found or v_subject<>new.subject_id then raise exception 'TOPIC_SUBJECT_MISMATCH'; end if;
 end loop;
 if exists(select 1 from public.topics where parent_id=new.id and subject_id<>new.subject_id) then raise exception 'TOPIC_SUBJECT_MISMATCH'; end if;
 return new;
end; $$;
create trigger topics_validate before insert or update on public.topics for each row execute function private.validate_topic();

-- Shared validator is private; SQL uses explicit branches rather than dynamic identifiers.
create function private.save_taxonomy(p_kind text,p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; v_id uuid := coalesce(p_id,gen_random_uuid()); v_allowed text[]; v_before jsonb; v_after jsonb;
begin
 perform pg_catalog.pg_advisory_xact_lock(12012026,2);
 v_actor := private.require_active(true);
 if p_kind='category' then v_allowed := array['name','slug','description','icon_key','sort_order','is_active'];
 elsif p_kind='subject' then v_allowed := array['name','slug','description','category_id','sort_order','is_active'];
 elsif p_kind='topic' then v_allowed := array['name','slug','subject_id','parent_id','is_active'];
 else raise exception 'VALIDATION_ERROR'; end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>10000 then raise exception 'VALIDATION_ERROR'; end if;
 if exists(select 1 from jsonb_object_keys(p_data) k where not k=any(v_allowed))
 or not (p_data ? 'name' and p_data ? 'slug' and p_data ? 'is_active')
 or jsonb_typeof(p_data->'name')<>'string' or jsonb_typeof(p_data->'slug')<>'string'
 or jsonb_typeof(p_data->'is_active')<>'boolean' then raise exception 'VALIDATION_ERROR'; end if;
 if p_kind='category' then
   select to_jsonb(c) into v_before from public.categories c where id=v_id;
   if p_id is not null and v_before is null then raise exception 'NOT_FOUND'; end if;
   insert into public.categories(id,name,slug,description,icon_key,sort_order,is_active)
   values(v_id,btrim(p_data->>'name'),p_data->>'slug',coalesce(p_data->>'description',''),coalesce(p_data->>'icon_key','book'),coalesce((p_data->>'sort_order')::integer,0),(p_data->>'is_active')::boolean)
   on conflict(id) do update set name=excluded.name,slug=excluded.slug,description=excluded.description,icon_key=excluded.icon_key,sort_order=excluded.sort_order,is_active=excluded.is_active;
   select to_jsonb(c) into v_after from public.categories c where id=v_id;
 elsif p_kind='subject' then
   select to_jsonb(s) into v_before from public.subjects s where id=v_id;
   if p_id is not null and v_before is null then raise exception 'NOT_FOUND'; end if;
   insert into public.subjects(id,category_id,name,slug,description,sort_order,is_active)
   values(v_id,(p_data->>'category_id')::uuid,btrim(p_data->>'name'),p_data->>'slug',coalesce(p_data->>'description',''),coalesce((p_data->>'sort_order')::integer,0),(p_data->>'is_active')::boolean)
   on conflict(id) do update set category_id=excluded.category_id,name=excluded.name,slug=excluded.slug,description=excluded.description,sort_order=excluded.sort_order,is_active=excluded.is_active;
   select to_jsonb(s) into v_after from public.subjects s where id=v_id;
 else
   select to_jsonb(t) into v_before from public.topics t where id=v_id;
   if p_id is not null and v_before is null then raise exception 'NOT_FOUND'; end if;
   insert into public.topics(id,subject_id,parent_id,name,slug,is_active)
   values(v_id,(p_data->>'subject_id')::uuid,(p_data->>'parent_id')::uuid,btrim(p_data->>'name'),p_data->>'slug',(p_data->>'is_active')::boolean)
   on conflict(id) do update set subject_id=excluded.subject_id,parent_id=excluded.parent_id,name=excluded.name,slug=excluded.slug,is_active=excluded.is_active;
   select to_jsonb(t) into v_after from public.topics t where id=v_id;
 end if;
 insert into private.audit_logs(actor_id,action,target_type,target_id,metadata) values(v_actor,'save_taxonomy',p_kind,v_id,jsonb_build_object('before',v_before,'after',v_after));
 return v_id;
exception
 when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then raise exception 'VALIDATION_ERROR';
 when unique_violation then raise exception 'SLUG_ALREADY_EXISTS';
 when foreign_key_violation then raise exception 'INVALID_PARENT';
end; $$;
create function public.admin_save_category(p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
begin return private.save_taxonomy('category',p_id,p_data); end; $$;
create function public.admin_save_subject(p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
begin return private.save_taxonomy('subject',p_id,p_data); end; $$;
create function public.admin_save_topic(p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
begin return private.save_taxonomy('topic',p_id,p_data); end; $$;
create function public.admin_get_taxonomy() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
 perform private.require_active(true);
 return jsonb_build_object(
 'categories',coalesce((select jsonb_agg(c order by c.sort_order,c.id) from public.categories c),'[]'::jsonb),
 'subjects',coalesce((select jsonb_agg(s order by s.sort_order,s.id) from public.subjects s),'[]'::jsonb),
 'topics',coalesce((select jsonb_agg(t order by t.name,t.id) from public.topics t),'[]'::jsonb));
end; $$;

-- Explicit grants per signature; default grants never authorize business operations.
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.get_my_profile(), public.update_my_profile(text,boolean),
 public.admin_set_user_role(uuid,text),public.admin_set_user_status(uuid,text),
 public.admin_list_users(integer,integer,text), public.list_audit_logs(integer,integer),
 public.admin_save_category(uuid,jsonb),public.admin_save_subject(uuid,jsonb),public.admin_save_topic(uuid,jsonb),public.admin_get_taxonomy()
 from public, anon, authenticated;
grant execute on function public.get_my_profile(), public.update_my_profile(text,boolean),
 public.admin_set_user_role(uuid,text),public.admin_set_user_status(uuid,text),
 public.admin_list_users(integer,integer,text),public.list_audit_logs(integer,integer),
 public.admin_save_category(uuid,jsonb),public.admin_save_subject(uuid,jsonb),public.admin_save_topic(uuid,jsonb),public.admin_get_taxonomy()
 to authenticated;
