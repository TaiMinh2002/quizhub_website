// Requires disposable localhost Supabase; no hosted/production URLs are accepted.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { readLocalTestConfig } from '../../scripts/local-test-config.mjs'
test('Supabase Phase 2: real JWT owner isolation, immutable snapshots and code rotation races', async () => {
  const { url, key, serviceKey, dbUrl } = readLocalTestConfig()
  const options = {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }
  const root = createClient(url, serviceKey, options),
    sql = new pg.Client({ connectionString: dbUrl }),
    ids = []
  let connected = false
  async function account() {
    const email = `phase2-${randomUUID()}@example.test`,
      password = `Local-${randomUUID()}!`
    const { data, error } = await root.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    assert.ifError(error)
    ids.push(data.user.id)
    const client = createClient(url, key, options)
    assert.ifError(
      (await client.auth.signInWithPassword({ email, password })).error,
    )
    return client
  }
  async function ok(client, name, params) {
    const { data, error } = await client.rpc(name, params)
    assert.ifError(error)
    return data
  }
  async function denied(promise) {
    assert.ok((await promise).error, 'Expected API access denial')
  }
  try {
    await sql.connect()
    connected = true
    const a = await account(),
      b = await account(),
      anon = createClient(url, key, options)
    const subject = await anon
      .from('subjects')
      .select('id')
      .eq('slug', 'javascript')
      .single()
    assert.ifError(subject.error)
    const bank = await ok(a, 'create_question_bank', {
      p_subject_id: subject.data.id,
      p_title: 'Local Phase 2 fixture',
      p_description: '',
    })
    const payload = {
      type: 'true_false',
      content: { blocks: [{ kind: 'text', text: 'Local fixture question' }] },
      options: [],
      answer_key: { value: true },
      explanation: [{ kind: 'text', text: 'private local fixture solution' }],
      difficulty: 'easy',
      points: 1,
      tags: [],
      topic_id: null,
      group_id: null,
    }
    const question = await ok(a, 'save_question', {
      p_bank_id: bank,
      p_question_id: null,
      p_payload: payload,
      p_expected_revision: null,
    })
    await denied(b.rpc('get_my_question_bank', { p_bank_id: bank }))
    await denied(b.rpc('list_my_questions', { p_bank_id: bank }))
    await denied(
      anon.rpc('save_question', {
        p_bank_id: bank,
        p_question_id: null,
        p_payload: payload,
        p_expected_revision: null,
      }),
    )
    await denied(b.schema('private').from('answer_keys').select('*'))
    const config = {
      title: 'Local Phase 2 quiz',
      description: 'Isolated test fixture',
      subject_id: subject.data.id,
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
    }
    const quiz = await ok(a, 'create_quiz_draft', { p_config: config })
    const saveParams = {
      p_quiz_id: quiz,
      p_config: config,
      p_items: [{ question_id: question.id }],
      p_expected_revision: 1,
    }
    const racing = await Promise.all([
      a.rpc('save_quiz_draft', saveParams),
      a.rpc('save_quiz_draft', saveParams),
    ])
    assert.equal(racing.filter((response) => !response.error).length, 1)
    const revision = racing.find((response) => !response.error).data
    const published = await ok(a, 'publish_quiz', {
      p_quiz_id: quiz,
      p_expected_revision: revision,
    })
    await denied(b.rpc('get_my_quiz_editor', { p_quiz_id: quiz }))
    await denied(b.from('quiz_versions').select('*'))
    const detail = await ok(anon, 'get_quiz_detail', { p_quiz_id: quiz })
    for (const field of [
      'answer_key',
      'explanation',
      'options',
      'content',
      'key_snapshot',
      'source_fingerprint',
    ])
      assert.ok(!JSON.stringify(detail).includes(`"${field}"`))
    await ok(a, 'save_question', {
      p_bank_id: bank,
      p_question_id: question.id,
      p_payload: {
        ...payload,
        content: { blocks: [{ kind: 'text', text: 'Edited source' }] },
      },
      p_expected_revision: 1,
    })
    assert.equal(
      (
        await sql.query(
          'select content_snapshot from private.quiz_version_items where version_id=$1',
          [published.version_id],
        )
      ).rows[0].content_snapshot.blocks[0].text,
      'Local fixture question',
    )
    const next = await ok(a, 'save_quiz_draft', {
      ...saveParams,
      p_config: { ...config, visibility: 'unlisted' },
      p_expected_revision: published.revision,
    })
    await ok(a, 'publish_quiz', { p_quiz_id: quiz, p_expected_revision: next })
    const code = await ok(a, 'rotate_quiz_code', {
      p_quiz_id: quiz,
      p_expires_at: null,
    })
    assert.equal((await ok(b, 'redeem_quiz_code', { p_code: code })).ok, true)
    await ok(b, 'get_quiz_detail', { p_quiz_id: quiz })
    // Whether redeem wins or loses the lock, old grants must be invalid after rotation commits.
    await Promise.all([
      b.rpc('redeem_quiz_code', { p_code: code }),
      a.rpc('rotate_quiz_code', { p_quiz_id: quiz, p_expires_at: null }),
    ])
    await denied(b.rpc('get_quiz_detail', { p_quiz_id: quiz }))
    assert.equal(
      (await ok(b, 'redeem_quiz_code', { p_code: code })).error,
      'INVALID_OR_EXPIRED_CODE',
    )
  } finally {
    if (connected && ids.length) {
      // Session-local fixture teardown only: bypass immutable triggers for rows owned by these test users.
      // Product code has no path to perform this operation.
      try {
        await sql.query('begin')
        await sql.query("set local session_replication_role='replica'")
        const quizzes = (
          await sql.query(
            'select id from public.quizzes where owner_id=any($1::uuid[])',
            [ids],
          )
        ).rows.map((row) => row.id)
        const versions = (
          await sql.query(
            'select id from public.quiz_versions where quiz_id=any($1::uuid[])',
            [quizzes],
          )
        ).rows.map((row) => row.id)
        const questions = (
          await sql.query(
            'select q.id from private.questions q join private.question_banks b on b.id=q.bank_id where b.owner_id=any($1::uuid[])',
            [ids],
          )
        ).rows.map((row) => row.id)
        await sql.query(
          'delete from private.quiz_version_keys where version_item_id in(select id from private.quiz_version_items where version_id=any($1::uuid[]))',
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
        await sql.query(
          'delete from private.quiz_restrictions where quiz_id=any($1::uuid[])',
          [quizzes],
        )
        await sql.query('delete from public.quizzes where id=any($1::uuid[])', [
          quizzes,
        ])
        await sql.query(
          'delete from private.answer_keys where question_id=any($1::uuid[])',
          [questions],
        )
        await sql.query(
          'delete from private.questions where id=any($1::uuid[])',
          [questions],
        )
        await sql.query(
          'delete from private.question_groups where bank_id in(select id from private.question_banks where owner_id=any($1::uuid[]))',
          [ids],
        )
        await sql.query(
          'delete from private.question_banks where owner_id=any($1::uuid[])',
          [ids],
        )
        await sql.query(
          'delete from private.rate_limits where actor_id=any($1::uuid[])',
          [ids],
        )
        await sql.query('commit')
      } catch (error) {
        await sql.query('rollback')
        throw error
      }
    }
    for (const id of ids) {
      const result = await root.auth.admin.deleteUser(id)
      assert.ifError(result.error)
    }
    if (connected) await sql.end()
  }
})
