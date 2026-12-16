create table private.student_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id),
  assignment_id uuid not null references private.assignments(id),
  attempt_id uuid references private.quiz_attempts(id) on delete cascade,
  available_at timestamptz not null,
  read_at timestamptz,
  revision integer not null default 1 check (revision > 0)
);

create unique index student_notification_assignment on private.student_notifications(recipient_id, assignment_id)
  where attempt_id is null;
create unique index student_notification_feedback on private.student_notifications(attempt_id)
  where attempt_id is not null;
create index student_notifications_feed on private.student_notifications(recipient_id, available_at desc, id desc);

alter table private.student_notifications enable row level security;
revoke all on private.student_notifications from public, anon, authenticated;

create function private.notify_assignment_recipient() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.removed_at is not null then return new; end if;
  if tg_op = 'UPDATE' then
    if old.removed_at is null then return new; end if;
  end if;

  insert into private.student_notifications(recipient_id, assignment_id, available_at)
  values(new.user_id, new.assignment_id, clock_timestamp())
  on conflict (recipient_id, assignment_id) where attempt_id is null
    do update set available_at = excluded.available_at, read_at = null,
      revision = private.student_notifications.revision + 1;
  return new;
end;
$$;

create trigger notify_assignment_recipient after insert or update of removed_at on private.assignment_members
  for each row execute function private.notify_assignment_recipient();

create function private.notify_assignment_feedback() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.general_comment = '' and new.item_comments = '{}'::jsonb then
    delete from private.student_notifications where attempt_id = new.attempt_id;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if old.general_comment = new.general_comment and old.item_comments = new.item_comments then
      return new;
    end if;
  end if;

  insert into private.student_notifications(recipient_id, assignment_id, attempt_id, available_at)
    select a.user_id, a.assignment_id, a.id, greatest(clock_timestamp(), a.review_release_at)
    from private.quiz_attempts a
    join public.quiz_versions v on v.id = a.version_id
    where a.id = new.attempt_id and a.status = 'submitted' and a.assignment_id is not null
      and (v.review_policy = 'immediate' or (v.review_policy = 'after_close' and a.review_release_at is not null))
  on conflict (attempt_id) where attempt_id is not null
    do update set available_at = excluded.available_at, read_at = null,
      revision = private.student_notifications.revision + 1;
  return new;
end;
$$;

create trigger notify_assignment_feedback after insert or update on private.assignment_feedback
  for each row execute function private.notify_assignment_feedback();

-- Apply current visibility when serving notices, including notices written before a revocation.
create function private.visible_student_notifications(p_actor uuid)
returns table(id uuid, class_id uuid, assignment_id uuid, attempt_id uuid, assignment_title text,
  class_name text, available_at timestamptz, read_at timestamptz, revision integer)
language sql stable security definer set search_path='' as $$
  select n.id, a.class_id, a.id, n.attempt_id, a.title, c.name, n.available_at, n.read_at, n.revision
  from private.student_notifications n
  join private.assignments a on a.id = n.assignment_id
  join private.classes c on c.id = a.class_id
  join public.quizzes q on q.id = a.quiz_id and q.moderation_status = 'visible'
  where n.recipient_id = p_actor and n.available_at <= statement_timestamp()
    and (
      (n.attempt_id is null and a.status = 'active' and c.status = 'active'
        and private.assignment_access(a.id, p_actor))
      or exists (
        select 1 from private.quiz_attempts attempt
        join private.assignment_feedback f on f.attempt_id = attempt.id
        join public.quiz_versions v on v.id = attempt.version_id
        where attempt.id = n.attempt_id and attempt.assignment_id = a.id
          and attempt.user_id = p_actor and attempt.status = 'submitted'
          and (f.general_comment <> '' or f.item_comments <> '{}'::jsonb)
          and (v.review_policy = 'immediate'
            or (v.review_policy = 'after_close' and attempt.review_release_at <= statement_timestamp()))
      )
    );
$$;

create function public.list_student_notifications(p_offset integer default 0, p_limit integer default 24)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := private.require_active();
begin
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit not between 1 and 50 then
    raise exception 'VALIDATION_ERROR';
  end if;
  return (
    with visible as materialized (select * from private.visible_student_notifications(v_actor))
    select jsonb_build_object(
      'unread_count', (select count(*) from visible where read_at is null),
      'total', (select count(*) from visible),
      'items', (
        select coalesce(jsonb_agg(to_jsonb(page) order by page.available_at desc, page.id desc), '[]'::jsonb)
        from (select * from visible order by available_at desc, id desc limit p_limit offset p_offset) page
      )
    )
  );
end;
$$;

create function public.read_student_notification(p_notification_id uuid, p_revision integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := private.require_active();
begin
  update private.student_notifications n set read_at = coalesce(n.read_at, clock_timestamp())
    where n.id = p_notification_id and n.recipient_id = v_actor and n.revision = p_revision
      and exists(select 1 from private.visible_student_notifications(v_actor) v where v.id = n.id);
  return found;
end;
$$;

revoke all on function private.notify_assignment_recipient(), private.notify_assignment_feedback(),
  private.visible_student_notifications(uuid) from public, anon, authenticated;
revoke all on function public.list_student_notifications(integer,integer),
  public.read_student_notification(uuid,integer) from public, anon, authenticated;
grant execute on function public.list_student_notifications(integer,integer),
  public.read_student_notification(uuid,integer) to authenticated;
