alter table private.listening_audio add column photo_path text
  check (photo_path is null or photo_path ~ '^pilot/[a-z0-9-]+[.]jpg$');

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
          case when m.photo_path is not null then jsonb_build_object('photo_path', m.photo_path)
               else '{}'::jsonb end ||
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

do $$
begin
  if to_regclass('storage.buckets') is not null then
    update storage.buckets set allowed_mime_types = array['audio/mp4', 'image/jpeg']
    where id = 'quiz-listening';
  end if;
end;
$$;
