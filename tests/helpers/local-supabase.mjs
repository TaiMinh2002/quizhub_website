import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { readLocalTestConfig } from '../../scripts/local-test-config.mjs'
export async function withLocalSupabase(run) {
  const { url, key, serviceKey: service, dbUrl } = readLocalTestConfig()
  const options = {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
    root = createClient(url, service, options),
    sql = new pg.Client({ connectionString: dbUrl }),
    ids = []
  const anon = createClient(url, key, options)
  const rpc = async (client, name, params = {}) => {
    const result = await client.rpc(name, params)
    assert.ifError(result.error)
    return result.data
  }
  let connected = false
  async function account(role = 'member') {
    assert.ok(['member', 'teacher', 'moderator', 'admin'].includes(role))
    const email = `phase6-${randomUUID()}@example.test`,
      password = `Local-${randomUUID()}!`,
      created = await root.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      })
    assert.ifError(created.error)
    ids.push(created.data.user.id)
    if (role !== 'member')
      await sql.query('update public.profiles set role=$2 where id=$1', [
        created.data.user.id,
        role,
      ])
    const client = createClient(url, key, options)
    assert.ifError(
      (await client.auth.signInWithPassword({ email, password })).error,
    )
    return { client, id: created.data.user.id, email, password }
  }
  async function quiz(author, count = 40, extra = {}) {
    assert.ok(count >= 1 && count <= 50)
    const subject = await anon
      .from('subjects')
      .select('id')
      .eq('slug', 'javascript')
      .single()
    assert.ifError(subject.error)
    const bank = await rpc(author, 'create_question_bank', {
      p_subject_id: subject.data.id,
      p_title: 'Original Phase 6 local bank',
      p_description: '',
    })
    await rpc(author, 'import_questions', {
      p_bank_id: bank,
      p_client_batch_id: randomUUID(),
      p_rows: Array.from({ length: count }, (_, i) => ({
        type: 'true_false',
        content: {
          blocks: [{ kind: 'text', text: `Original local question ${i + 1}` }],
        },
        options: [],
        answer_key: { value: false },
        explanation: [],
        difficulty: 'easy',
        points: 1,
        topic_id: null,
        group_id: null,
        tags: [],
      })),
    })
    const sources = await rpc(author, 'list_my_questions', {
      p_bank_id: bank,
      p_limit: 50,
    })
    const config = {
      title: 'Original Phase 6 local quiz',
      description: 'Disposable test fixture',
      subject_id: subject.data.id,
      difficulty: 'easy',
      mode: 'practice',
      visibility: 'public',
      duration_seconds: null,
      max_attempts: 1,
      opens_at: null,
      closes_at: null,
      review_policy: 'score_only',
      shuffle_questions: true,
      shuffle_options: true,
      passing_score: 5,
      leaderboard_enabled: false,
      allow_report: true,
      ...extra,
    }
    const id = await rpc(author, 'create_quiz_draft', { p_config: config }),
      revision = await rpc(author, 'save_quiz_draft', {
        p_quiz_id: id,
        p_config: config,
        p_items: sources.map((q) => ({ question_id: q.id })),
        p_expected_revision: 1,
      })
    const version = await rpc(author, 'publish_quiz', {
      p_quiz_id: id,
      p_expected_revision: revision,
    })
    return { id, version, config }
  }
  try {
    await sql.connect()
    connected = true
    return await run({
      account,
      quiz,
      rpc,
      sql,
      anon,
      root,
      ids,
      url,
      key,
      dbUrl,
    })
  } finally {
    if (connected && ids.length) {
      await sql.query('rollback')
      await sql.query('begin')
      try {
        await sql.query("set local session_replication_role='replica'")
        const quizzes = (
          await sql.query(
            'select id from public.quizzes where owner_id=any($1::uuid[])',
            [ids],
          )
        ).rows.map((r) => r.id)
        const attempts = (
          await sql.query(
            'select id from private.quiz_attempts where user_id=any($1::uuid[]) or quiz_id=any($2::uuid[])',
            [ids, quizzes],
          )
        ).rows.map((r) => r.id)
        for (const table of ['reports', 'reviews', 'favorites'])
          await sql.query(
            `delete from private.${table} where quiz_id=any($1::uuid[])`,
            [quizzes],
          )
        await sql.query(
          'delete from private.quiz_restrictions where quiz_id=any($1::uuid[])',
          [quizzes],
        )
        await sql.query(
          'delete from private.actor_revocations where user_id=any($1::uuid[])',
          [ids],
        )
        for (const table of [
          'attempt_answers',
          'attempt_events',
          'attempt_items',
        ])
          await sql.query(
            `delete from private.${table} where attempt_id=any($1::uuid[])`,
            [attempts],
          )
        await sql.query(
          'delete from private.attempt_start_requests where user_id=any($1::uuid[])',
          [ids],
        )
        await sql.query(
          'delete from private.quiz_attempts where id=any($1::uuid[])',
          [attempts],
        )
        await sql.query(
          'delete from private.attempt_scopes where user_id=any($1::uuid[])',
          [ids],
        )
        const versions = (
          await sql.query(
            'select id from public.quiz_versions where quiz_id=any($1::uuid[])',
            [quizzes],
          )
        ).rows.map((r) => r.id)
        await sql.query(
          'delete from private.quiz_version_keys where version_item_id in (select id from private.quiz_version_items where version_id=any($1::uuid[]))',
          [versions],
        )
        for (const table of ['quiz_version_items', 'quiz_version_groups'])
          await sql.query(
            `delete from private.${table} where version_id=any($1::uuid[])`,
            [versions],
          )
        for (const table of [
          'quiz_draft_items',
          'quiz_drafts',
          'quiz_access_codes',
          'quiz_access_grants',
        ])
          await sql.query(
            `delete from private.${table} where quiz_id=any($1::uuid[])`,
            [quizzes],
          )
        await sql.query(
          'delete from public.quiz_versions where quiz_id=any($1::uuid[])',
          [quizzes],
        )
        await sql.query('delete from public.quizzes where id=any($1::uuid[])', [
          quizzes,
        ])
        const banks = (
          await sql.query(
            'select id from private.question_banks where owner_id=any($1::uuid[])',
            [ids],
          )
        ).rows.map((r) => r.id)
        await sql.query(
          'delete from private.import_batches where owner_id=any($1::uuid[])',
          [ids],
        )
        await sql.query(
          'delete from private.answer_keys where question_id in (select id from private.questions where bank_id=any($1::uuid[]))',
          [banks],
        )
        await sql.query(
          'delete from private.questions where bank_id=any($1::uuid[])',
          [banks],
        )
        await sql.query(
          'delete from private.question_groups where bank_id=any($1::uuid[])',
          [banks],
        )
        await sql.query(
          'delete from private.question_banks where id=any($1::uuid[])',
          [banks],
        )
        await sql.query(
          'delete from private.rate_limits where actor_id=any($1::uuid[])',
          [ids],
        )
        await sql.query(
          'delete from private.audit_logs where actor_id=any($1::uuid[])',
          [ids],
        )
        await sql.query('commit')
      } catch (e) {
        await sql.query('rollback')
        throw e
      }
    }
    try {
      for (const id of ids)
        assert.ifError((await root.auth.admin.deleteUser(id)).error)
    } finally {
      if (connected) await sql.end()
    }
  }
}
