import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readdir, readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
export const author = '20000000-0000-4000-8000-000000000001',
  learner = '20000000-0000-4000-8000-000000000002',
  other = '20000000-0000-4000-8000-000000000003'
export async function examFixture({
  storage = false,
  realtime = false,
  receipt = false,
} = {}) {
  const db = receipt ? new PGlite({ extensions: { pgcrypto } }) : new PGlite()
  try {
    await db.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
    )
    if (storage)
      await db.exec(`
      create schema storage;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text,metadata jsonb,primary key(bucket_id,name));
      alter table storage.objects enable row level security;
      grant usage on schema storage to authenticated,anon;
      grant select,insert,delete on storage.objects to authenticated;
      create function storage.allow_only_operation(p_operation text) returns boolean language sql stable as $$
        select p_operation=current_setting('storage.operation',true)
      $$;
    `)
    if (realtime)
      await db.exec(`
      create schema realtime;
      create table realtime.messages(topic text, extension text, event text, payload jsonb, private boolean);
      alter table realtime.messages enable row level security;
      grant usage on schema realtime to authenticated;
      grant select on realtime.messages to authenticated;
      create function realtime.topic() returns text language sql stable as $$
        select current_setting('test.realtime_topic',true)
      $$;
      create function realtime.send(p_payload jsonb,p_event text,p_topic text,p_private boolean)
        returns void language sql as $$
        insert into realtime.messages values(p_topic,'broadcast',p_event,p_payload,p_private)
      $$;
    `)
    if (receipt)
      await db.exec(`
        create schema extensions;
        create extension pgcrypto with schema extensions;
        create schema vault;
        create table vault.decrypted_secrets(name text primary key,decrypted_secret text);
      `)
    for (const name of (
      await readdir(new URL('../../supabase/migrations', import.meta.url))
    )
      .filter((name) => name.endsWith('.sql'))
      .sort())
      await db.exec(
        await readFile(
          new URL(`../../supabase/migrations/${name}`, import.meta.url),
          'utf8',
        ),
      )
    await db.exec(
      await readFile(
        new URL('../../supabase/seed.sql', import.meta.url),
        'utf8',
      ),
    )
    for (const id of [author, learner, other])
      await db.query('insert into auth.users(id) values($1)', [id])
    const subject = (
      await db.query("select id from public.subjects where slug='toan-hoc'")
    ).rows[0].id
    async function identity(id, role = 'authenticated') {
      if (!['authenticated', 'anon', 'postgres'].includes(role))
        throw new Error('Invalid test role')
      await db.exec('reset role')
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id || '',
      ])
      await db.exec(`set role ${role}`)
    }
    async function rpc(name, values = []) {
      return (
        await db.query(
          `select public.${name}(${values.map((_, i) => `$${i + 1}`).join(',')}) as data`,
          values,
        )
      ).rows[0].data
    }
    async function quiz(extra = {}, topicId = null) {
      await identity(author)
      const bank = await rpc('create_question_bank', [
        subject,
        'Local exam bank',
        '',
      ])
      const group = await rpc('save_question_group', [
        bank,
        null,
        'Shared passage',
        [{ kind: 'text', text: 'An original passage' }],
        null,
      ])
      const questions = []
      for (const [type, points] of [
        ['single_choice', 2],
        ['multiple_choice', 3],
        ['true_false', 1],
        ['fill_blank', 4],
      ]) {
        const options = type.includes('choice')
          ? [0, 1, 2].map((n) => ({ id: randomUUID(), text: `Choice ${n}` }))
          : []
        const key =
          type === 'single_choice'
            ? { option_ids: [options[0].id] }
            : type === 'multiple_choice'
              ? { option_ids: [options[0].id, options[1].id] }
              : type === 'true_false'
                ? { value: false }
                : { accepted: ['Hà Nội'], case_sensitive: false }
        const payload = {
          type,
          points,
          content: { blocks: [{ kind: 'text', text: `Question ${type}` }] },
          options,
          answer_key: key,
          explanation: [{ kind: 'text', text: 'Private explanation' }],
          difficulty: 'easy',
          topic_id: topicId,
          group_id:
            type === 'true_false' || type === 'fill_blank' ? group.id : null,
          tags: [],
        }
        const saved = await rpc('save_question', [bank, null, payload, null])
        questions.push({ ...payload, id: saved.id })
      }
      const config = {
        title: 'Fixture exam',
        description: 'Original local test',
        subject_id: subject,
        difficulty: 'easy',
        mode: 'practice',
        visibility: 'public',
        duration_seconds: null,
        max_attempts: 1,
        opens_at: null,
        closes_at: null,
        review_policy: 'immediate',
        shuffle_questions: true,
        shuffle_options: true,
        passing_score: 5,
        leaderboard_enabled: false,
        allow_report: true,
        ...extra,
      }
      const id = await rpc('create_quiz_draft', [config]),
        revision = await rpc('save_quiz_draft', [
          id,
          config,
          questions.map((q) => ({ question_id: q.id })),
          1,
        ]),
        published = await rpc('publish_quiz', [id, revision])
      return {
        id,
        questions,
        version_id: published.version_id,
        revision: published.revision,
        config,
      }
    }
    return { db, identity, rpc, quiz }
  } catch (error) {
    await db.close()
    throw error
  }
}
