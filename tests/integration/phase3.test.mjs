// Real Supabase Auth/PostgREST + PostgreSQL concurrency checks. Local disposable DB only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { readLocalTestConfig } from '../../scripts/local-test-config.mjs'
test('Supabase Phase 3: start/save/submit races, cutoff after lock, JWT isolation and policy-aware grading', async () => {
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
    locker = new pg.Client({ connectionString: dbUrl }),
    ids = []
  let connected = false,
    locked = false
  async function account() {
    const email = `phase3-${randomUUID()}@example.test`,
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
    await locker.connect()
    locked = true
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
        p_title: 'Phase 3 local fixture',
        p_description: '',
      }),
      sources = []
    for (const [type, points] of [
      ['single_choice', 2],
      ['multiple_choice', 3],
      ['true_false', 1],
      ['fill_blank', 4],
    ]) {
      const options = type.includes('choice')
        ? [0, 1, 2].map((n) => ({ id: randomUUID(), text: `Choice ${n}` }))
        : []
      const answer_key =
        type === 'single_choice'
          ? { option_ids: [options[0].id] }
          : type === 'multiple_choice'
            ? { option_ids: [options[0].id, options[1].id] }
            : type === 'true_false'
              ? { value: false }
              : { accepted: ['Hà Nội'], case_sensitive: false }
      const saved = await ok(author, 'save_question', {
        p_bank_id: bank,
        p_question_id: null,
        p_expected_revision: null,
        p_payload: {
          type,
          points,
          options,
          answer_key,
          content: {
            blocks: [{ kind: 'text', text: 'Original local question' }],
          },
          explanation: [],
          difficulty: 'easy',
          topic_id: null,
          group_id: null,
          tags: [],
        },
      })
      sources.push({ id: saved.id, type, key: answer_key })
    }
    const config = {
      title: 'Local exam fixture',
      description: 'Disposable test',
      subject_id: subject.data.id,
      difficulty: 'easy',
      mode: 'exam',
      visibility: 'public',
      duration_seconds: 60,
      max_attempts: 2,
      opens_at: null,
      closes_at: null,
      review_policy: 'score_only',
      shuffle_questions: true,
      shuffle_options: true,
      passing_score: 5,
      leaderboard_enabled: false,
      allow_report: true,
    }
    const quiz = await ok(author, 'create_quiz_draft', { p_config: config }),
      revision = await ok(author, 'save_quiz_draft', {
        p_quiz_id: quiz,
        p_config: config,
        p_items: sources.map((source) => ({ question_id: source.id })),
        p_expected_revision: 1,
      })
    await ok(author, 'publish_quiz', {
      p_quiz_id: quiz,
      p_expected_revision: revision,
    })
    assert.ok(
      (
        await anon.rpc('start_attempt', {
          p_quiz_id: quiz,
          p_client_request_id: randomUUID(),
        })
      ).error,
    )
    const racing = await Promise.all([
      learner.rpc('start_attempt', {
        p_quiz_id: quiz,
        p_client_request_id: randomUUID(),
      }),
      learner.rpc('start_attempt', {
        p_quiz_id: quiz,
        p_client_request_id: randomUUID(),
      }),
    ])
    for (const result of racing) assert.ifError(result.error)
    assert.equal(racing[0].data.attempt_id, racing[1].data.attempt_id)
    const id = racing[0].data.attempt_id,
      payload = await ok(learner, 'get_attempt', { p_attempt_id: id })
    const serialized = JSON.stringify(payload)
    for (const field of [
      'answer_key',
      'explanation',
      'is_correct',
      'earned_points',
    ])
      assert.ok(!serialized.includes(`"${field}"`))
    assert.ok((await other.rpc('get_attempt', { p_attempt_id: id })).error)
    assert.ok(
      (
        await learner
          .schema('private')
          .from('quiz_attempts')
          .update({ score_10: 10 })
          .eq('id', id)
      ).error,
    )
    const changes = payload.items.map((item) => {
      const source = sources.find((source) => source.type === item.type)
      return {
        attempt_item_id: item.id,
        response:
          item.type === 'fill_blank'
            ? { text: '  HÀ  NỘI ' }
            : item.type === 'multiple_choice'
              ? { option_ids: [source.key.option_ids[0]] }
              : source.key,
        flagged: false,
      }
    })
    const saves = await Promise.all([
      learner.rpc('save_attempt_answers', {
        p_attempt_id: id,
        p_expected_revision: payload.revision,
        p_changes: changes,
      }),
      learner.rpc('save_attempt_answers', {
        p_attempt_id: id,
        p_expected_revision: payload.revision,
        p_changes: changes,
      }),
    ])
    assert.equal(saves.filter((result) => !result.error).length, 1)
    const saved = saves.find((result) => !result.error).data
    const submits = await Promise.all([
      learner.rpc('submit_attempt', {
        p_attempt_id: id,
        p_expected_revision: saved.revision,
        p_final_changes: [],
      }),
      learner.rpc('submit_attempt', {
        p_attempt_id: id,
        p_expected_revision: saved.revision,
        p_final_changes: [],
      }),
    ])
    for (const result of submits) {
      assert.ifError(result.error)
      assert.equal(result.data.score_10, 7)
      assert.equal(result.data.review_available, false)
      assert.ok(!Object.hasOwn(result.data, 'correct_count'))
    }
    assert.equal(submits[0].data.revision, submits[1].data.revision)
    const second = await ok(learner, 'start_attempt', {
        p_quiz_id: quiz,
        p_client_request_id: randomUUID(),
      }),
      secondPayload = await ok(learner, 'get_attempt', {
        p_attempt_id: second.attempt_id,
      })
    // Hold the row beyond its deadline. Save must check wall time after acquiring the row lock.
    await sql.query(
      "update private.quiz_attempts set started_at=clock_timestamp()-interval '57 seconds',deadline_at=clock_timestamp()+interval '3 seconds' where id=$1",
      [second.attempt_id],
    )
    await locker.query('begin')
    await locker.query(
      'select id from private.quiz_attempts where id=$1 for update',
      [second.attempt_id],
    )
    const pending = learner
      .rpc('save_attempt_answers', {
        p_attempt_id: second.attempt_id,
        p_expected_revision: secondPayload.revision,
        p_changes: [
          {
            attempt_item_id: secondPayload.items[0].id,
            response: null,
            flagged: true,
          },
        ],
      })
      .then((result) => result)
    let observed = false
    for (let index = 0; index < 20; index++) {
      const probe = (
        await sql.query(
          "select exists(select 1 from pg_stat_activity where wait_event_type='Lock' and query ilike '%save_attempt_answers%') as blocked, (select deadline_at>clock_timestamp() from private.quiz_attempts where id=$1) as before_cutoff",
          [second.attempt_id],
        )
      ).rows[0]
      if (probe.blocked) {
        assert.equal(
          probe.before_cutoff,
          true,
          'The save must reach the lock before the deadline',
        )
        observed = true
        break
      }
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    assert.equal(
      observed,
      true,
      'Expected the PostgREST save to wait on the attempt row lock',
    )
    const remaining = Number(
      (
        await sql.query(
          'select greatest(0,extract(epoch from deadline_at-clock_timestamp())) as seconds from private.quiz_attempts where id=$1',
          [second.attempt_id],
        )
      ).rows[0].seconds,
    )
    await new Promise((resolve) => setTimeout(resolve, remaining * 1000 + 200))
    await locker.query('commit')
    const late = await pending
    assert.ifError(late.error)
    assert.equal(late.data.error, 'ATTEMPT_EXPIRED')
    const result = await ok(learner, 'get_attempt_result', {
      p_attempt_id: second.attempt_id,
    })
    assert.equal(result.score_10, 0)
    assert.equal(result.status, 'expired')
    assert.equal(
      (
        await ok(learner, 'start_attempt', {
          p_quiz_id: quiz,
          p_client_request_id: randomUUID(),
        })
      ).error,
      'ATTEMPT_LIMIT_REACHED',
    )
  } finally {
    if (locked) {
      await locker.query('rollback').catch(() => {})
      await locker.end()
    }
    if (connected && ids.length) {
      try {
        await sql.query('begin')
        await sql.query("set local session_replication_role='replica'")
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
