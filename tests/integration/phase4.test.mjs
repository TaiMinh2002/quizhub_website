// Real Supabase Auth/PostgREST + PostgreSQL concurrency checks. Local disposable DB only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { readLocalTestConfig } from '../../scripts/local-test-config.mjs'
test('Supabase Phase 4: atomic concurrent import receipts, reports, JWT isolation and opt-in privacy', async () => {
  const { url, key, serviceKey, dbUrl } = readLocalTestConfig()
  const options = {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
    root = createClient(url, serviceKey, options),
    sql = new pg.Client({ connectionString: dbUrl }),
    ids = []
  let connected = false
  async function account() {
    const email = `phase4-${randomUUID()}@example.test`,
      password = `Local-${randomUUID()}!`
    const created = await root.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    assert.ifError(created.error)
    ids.push(created.data.user.id)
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
  try {
    await sql.connect()
    connected = true
    const author = await account(),
      learner = await account(),
      other = await account(),
      anon = createClient(url, key, options)
    const subject = await anon
      .from('subjects')
      .select('id')
      .eq('slug', 'javascript')
      .single()
    assert.ifError(subject.error)
    const bank = await ok(author, 'create_question_bank', {
      p_subject_id: subject.data.id,
      p_title: 'Phase 4 local fixture',
      p_description: '',
    })
    const row = {
      type: 'true_false',
      content: { blocks: [{ kind: 'text', text: 'Imported fixture' }] },
      options: [],
      answer_key: { value: false },
      explanation: [],
      difficulty: 'easy',
      points: 1,
      topic_id: null,
      group_id: null,
      tags: [],
    }
    const batch = randomUUID(),
      payload = {
        p_bank_id: bank,
        p_rows: Array.from({ length: 50 }, () => row),
        p_client_batch_id: batch,
      }
    const receipts = await Promise.all([
      ok(author, 'import_questions', payload),
      ok(author, 'import_questions', payload),
    ])
    assert.deepEqual(receipts.map((r) => r.replayed).sort(), [false, true])
    assert.equal(
      (await ok(author, 'list_my_questions', { p_bank_id: bank, p_limit: 50 }))
        .length,
      50,
    )
    assert.equal(
      (await author.rpc('import_questions', { ...payload, p_rows: [row] }))
        .error?.message,
      'IMPORT_BATCH_CONFLICT',
    )
    assert.ok((await other.rpc('import_questions', payload)).error)
    const config = {
      title: 'Phase 4 tools',
      description: '',
      subject_id: subject.data.id,
      difficulty: 'easy',
      mode: 'practice',
      visibility: 'public',
      duration_seconds: null,
      max_attempts: 3,
      opens_at: null,
      closes_at: null,
      review_policy: 'immediate',
      shuffle_questions: true,
      shuffle_options: true,
      passing_score: 5,
      leaderboard_enabled: true,
      allow_report: true,
    }
    const quiz = await ok(author, 'create_quiz_draft', { p_config: config })
    const missing = await ok(author, 'generate_draft_items', {
      p_quiz_id: quiz,
      p_bank_id: bank,
      p_easy_count: 1,
      p_medium_count: 1,
      p_hard_count: 0,
      p_expected_revision: 1,
    })
    assert.equal(missing.missing.medium, 1)
    const generated = await ok(author, 'generate_draft_items', {
      p_quiz_id: quiz,
      p_bank_id: bank,
      p_easy_count: 2,
      p_medium_count: 0,
      p_hard_count: 0,
      p_expected_revision: 1,
    })
    await ok(author, 'publish_quiz', {
      p_quiz_id: quiz,
      p_expected_revision: generated.revision,
    })
    assert.ok(
      (
        await learner.rpc('upsert_review', {
          p_quiz_id: quiz,
          p_rating: 5,
          p_comment: 'No completion',
        })
      ).error,
    )
    const started = await ok(learner, 'start_attempt', {
      p_quiz_id: quiz,
      p_client_request_id: randomUUID(),
    })
    const attempt = await ok(learner, 'get_attempt', {
      p_attempt_id: started.attempt_id,
    })
    await ok(learner, 'submit_attempt', {
      p_attempt_id: started.attempt_id,
      p_expected_revision: attempt.revision,
      p_final_changes: attempt.items.map((item) => ({
        attempt_item_id: item.id,
        response: { value: true },
        flagged: false,
      })),
    })
    assert.equal((await ok(learner, 'get_my_dashboard', {})).completed_count, 1)
    assert.equal((await ok(learner, 'list_wrong_questions', {})).length, 2)
    assert.equal((await ok(other, 'list_wrong_questions', {})).length, 0)
    assert.ok(
      (await learner.rpc('get_creator_analytics', { p_quiz_id: quiz })).error,
    )
    const aggregate = await ok(author, 'get_creator_analytics', {
      p_quiz_id: quiz,
    })
    assert.equal(aggregate.completed_count, 1)
    assert.ok(!JSON.stringify(aggregate).includes('user_id'))
    await ok(learner, 'toggle_favorite', { p_quiz_id: quiz, p_favorite: true })
    assert.equal(
      (await ok(learner, 'get_my_quiz_engagement', { p_quiz_id: quiz }))
        .favorite,
      true,
    )
    assert.equal((await ok(other, 'list_my_favorites', {})).length, 0)
    const review = await ok(learner, 'upsert_review', {
      p_quiz_id: quiz,
      p_rating: 4,
      p_comment: '<script>literal</script>',
    })
    const reportParams = {
      p_quiz_id: quiz,
      p_reason: 'wrong_answer',
      p_details: 'Local fixture',
    }
    const reports = await Promise.all([
      ok(learner, 'create_report', reportParams),
      ok(learner, 'create_report', reportParams),
    ])
    assert.equal(reports[0], reports[1])
    assert.equal((await ok(other, 'list_my_reports', {})).length, 0)
    await sql.query("update private.reviews set status='hidden' where id=$1", [
      review,
    ])
    await ok(learner, 'upsert_review', {
      p_quiz_id: quiz,
      p_rating: 5,
      p_comment: 'Edited',
    })
    assert.equal(
      (await ok(anon, 'list_quiz_reviews', { p_quiz_id: quiz })).items.length,
      0,
    )
    await ok(learner, 'update_my_profile', {
      p_display_name: 'Opt-in fixture',
      p_leaderboard_opt_in: true,
    })
    const board = await ok(anon, 'get_leaderboard', { p_quiz_id: quiz })
    assert.equal(board.items.length, 1)
    for (const field of ['user_id', 'email', 'attempt_id'])
      assert.ok(!JSON.stringify(board).includes(`"${field}"`))
    await ok(learner, 'update_my_profile', {
      p_display_name: 'Opt-in fixture',
      p_leaderboard_opt_in: false,
    })
    assert.equal(
      (await ok(anon, 'get_leaderboard', { p_quiz_id: quiz })).items.length,
      0,
    )
    assert.ok(
      (await learner.schema('private').from('reviews').select('*')).error,
    )
  } finally {
    if (connected && ids.length) {
      try {
        await sql.query('begin')
        await sql.query("set local session_replication_role='replica'")
        for (const table of [
          'reports',
          'reviews',
          'favorites',
          'import_batches',
        ])
          await sql.query(
            `delete from private.${table} where ${table === 'reports' ? 'reporter_id' : table === 'import_batches' ? 'owner_id' : 'user_id'}=any($1::uuid[])`,
            [ids],
          )
        const quizzes = (
          await sql.query(
            'select id from public.quizzes where owner_id=any($1::uuid[])',
            [ids],
          )
        ).rows.map((row) => row.id)
        const attempts = (
          await sql.query(
            'select id from private.quiz_attempts where user_id=any($1::uuid[]) or quiz_id=any($2::uuid[])',
            [ids, quizzes],
          )
        ).rows.map((row) => row.id)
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
        const banks = (
          await sql.query(
            'select id from private.question_banks where owner_id=any($1::uuid[])',
            [ids],
          )
        ).rows.map((row) => row.id)
        await sql.query(
          'delete from private.answer_keys where question_id in(select id from private.questions where bank_id=any($1::uuid[]))',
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
        await sql.query('commit')
      } catch (error) {
        await sql.query('rollback')
        throw error
      }
    }
    for (const id of ids)
      assert.ifError((await root.auth.admin.deleteUser(id)).error)
    if (connected) await sql.end()
  }
})
