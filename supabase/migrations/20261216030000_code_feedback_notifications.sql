-- Assignment notices require a class assignment. Feedback notices are keyed by attempt.
alter table private.student_notifications
  alter column assignment_id drop not null,
  add constraint student_notification_target check (assignment_id is not null or attempt_id is not null);

create or replace function private.notify_assignment_feedback() returns trigger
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
    join public.quizzes q on q.id = a.quiz_id
    where a.id = new.attempt_id and a.status = 'submitted'
      and (a.assignment_id is not null or (v.visibility = 'unlisted' and a.user_id <> q.owner_id))
      and (v.review_policy = 'immediate' or (v.review_policy = 'after_close' and a.review_release_at is not null))
  on conflict (attempt_id) where attempt_id is not null
    do update set available_at = excluded.available_at, read_at = null,
      revision = private.student_notifications.revision + 1;
  return new;
end;
$$;

create or replace function private.visible_student_notifications(p_actor uuid)
returns table(id uuid, class_id uuid, assignment_id uuid, attempt_id uuid, assignment_title text,
  class_name text, available_at timestamptz, read_at timestamptz, revision integer)
language sql stable security definer set search_path='' as $$
  select n.id, a.class_id, a.id, n.attempt_id, coalesce(a.title, v.title), c.name,
    n.available_at, n.read_at, n.revision
  from private.student_notifications n
  left join private.assignments a on a.id = n.assignment_id
  left join private.classes c on c.id = a.class_id
  left join private.quiz_attempts attempt on attempt.id = n.attempt_id
  left join public.quiz_versions v on v.id = attempt.version_id
  left join private.assignment_feedback f on f.attempt_id = attempt.id
  join public.quizzes q on q.id = coalesce(a.quiz_id, attempt.quiz_id) and q.moderation_status = 'visible'
  where n.recipient_id = p_actor and n.available_at <= statement_timestamp()
    and (
      (n.attempt_id is null and a.status = 'active' and c.status = 'active'
        and private.assignment_access(a.id, p_actor))
      or (
        attempt.user_id = p_actor and attempt.status = 'submitted'
        and attempt.assignment_id is not distinct from n.assignment_id
        and (a.id is not null or (v.visibility = 'unlisted' and attempt.user_id <> q.owner_id))
        and (f.general_comment <> '' or f.item_comments <> '{}'::jsonb)
        and (v.review_policy = 'immediate'
          or (v.review_policy = 'after_close' and attempt.review_release_at <= statement_timestamp()))
      )
    );
$$;
