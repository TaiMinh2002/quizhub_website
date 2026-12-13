// Real Supabase Auth/PostgREST + PostgreSQL concurrency checks. Local disposable DB only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { readLocalTestConfig } from '../../scripts/local-test-config.mjs'
test('Supabase Phase 5: classroom JWT isolation, pinned scopes and membership-revoke lock race', async () => {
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
    const email = `phase5-${randomUUID()}@example.test`,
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
    const teacherId = (await author.auth.getUser()).data.user.id,
      learnerId = (await learner.auth.getUser()).data.user.id,
      otherId = (await other.auth.getUser()).data.user.id
    await sql.query(
      "update public.profiles set role='teacher' where id=any($1::uuid[])",
      [[teacherId, otherId]],
    )
    const subject = await anon
      .from('subjects')
      .select('id')
      .eq('slug', 'javascript')
      .single()
    assert.ifError(subject.error)
    const bank = await ok(author, 'create_question_bank', {
      p_subject_id: subject.data.id,
      p_title: 'Phase 5 local',
      p_description: '',
    })
    const question = await ok(author, 'save_question', {
      p_bank_id: bank,
      p_question_id: null,
      p_expected_revision: null,
      p_payload: {
        type: 'true_false',
        content: {
          blocks: [{ kind: 'text', text: 'Original assignment fixture' }],
        },
        options: [],
        answer_key: { value: false },
        explanation: [],
        difficulty: 'easy',
        points: 1,
        topic_id: null,
        group_id: null,
        tags: [],
      },
    })
    const config = {
      title: 'Private classroom quiz',
      description: '',
      subject_id: subject.data.id,
      difficulty: 'easy',
      mode: 'practice',
      visibility: 'private',
      duration_seconds: null,
      max_attempts: 3,
      opens_at: null,
      closes_at: new Date(Date.now() + 3600000).toISOString(),
      review_policy: 'after_close',
      shuffle_questions: true,
      shuffle_options: true,
      passing_score: 5,
      leaderboard_enabled: true,
      allow_report: true,
    }
    const quiz = await ok(author, 'create_quiz_draft', { p_config: config })
    const revision = await ok(author, 'save_quiz_draft', {
      p_quiz_id: quiz,
      p_config: config,
      p_items: [{ question_id: question.id }],
      p_expected_revision: 1,
    })
    const published = await ok(author, 'publish_quiz', {
      p_quiz_id: quiz,
      p_expected_revision: revision,
    })
    const classroom = await ok(author, 'create_class', {
      p_name: 'Phase 5 test class',
      p_description: '',
    })
    const code = await ok(author, 'rotate_class_code', {
      p_class_id: classroom,
    })
    assert.equal(
      (await ok(learner, 'join_class', { p_code: code })).class_id,
      classroom,
    )
    const assignment = await ok(author, 'create_assignment', {
      p_class_id: classroom,
      p_version_id: published.version_id,
      p_title: 'Local homework',
      p_opens_at: null,
      p_closes_at: new Date(Date.now() + 1800000).toISOString(),
    })
    assert.equal(
      (await ok(learner, 'get_class_detail', { p_class_id: classroom })).roster
        .length,
      0,
    )
    assert.ok(
      (
        await other.rpc('get_assignment_results', {
          p_assignment_id: assignment,
        })
      ).error,
    )
    assert.ok(
      (
        await learner.rpc('get_assignment_results', {
          p_assignment_id: assignment,
        })
      ).error,
    )
    const starts = await Promise.all([
      ok(learner, 'start_attempt', {
        p_quiz_id: quiz,
        p_assignment_id: assignment,
        p_client_request_id: randomUUID(),
      }),
      ok(learner, 'start_attempt', {
        p_quiz_id: quiz,
        p_assignment_id: assignment,
        p_client_request_id: randomUUID(),
      }),
    ])
    assert.equal(starts[0].attempt_id, starts[1].attempt_id)
    assert.ok(
      Date.parse(starts[0].deadline_at) <
        Date.parse(starts[0].review_release_at),
    )
    const payload = await ok(learner, 'get_attempt', {
        p_attempt_id: starts[0].attempt_id,
      }),
      item = payload.items[0]
    const saved = await ok(learner, 'save_attempt_answers', {
      p_attempt_id: starts[0].attempt_id,
      p_expected_revision: payload.revision,
      p_changes: [
        {
          attempt_item_id: item.id,
          response: { value: false },
          flagged: false,
        },
      ],
    })
    // Remove inside an uncommitted teacher transaction. A learner request must wait for
    // the SAME class lock and observe revocation after it is released, with no stale write.
    await sql.query('begin')
    const pid = (await sql.query('select pg_backend_pid() as pid')).rows[0].pid
    await sql.query("select set_config('request.jwt.claim.sub',$1,true)", [
      teacherId,
    ])
    await sql.query('set local role authenticated')
    await sql.query("select public.set_class_member_status($1,$2,'removed')", [
      classroom,
      learnerId,
    ])
    let settled = false
    const late = learner
      .rpc('save_attempt_answers', {
        p_attempt_id: starts[0].attempt_id,
        p_expected_revision: saved.revision,
        p_changes: [
          {
            attempt_item_id: item.id,
            response: { value: true },
            flagged: false,
          },
        ],
      })
      .then((r) => {
        settled = true
        return r
      })
    // A second privileged connection only observes the lock queue; it does not assert permissions.
    const observer = new pg.Client({ connectionString: dbUrl })
    await observer.connect()
    let blocked = false
    try {
      for (let n = 0; n < 40; n++) {
        blocked = (
          await observer.query(
            'select exists(select 1 from pg_stat_activity where $1=any(pg_blocking_pids(pid))) as blocked',
            [pid],
          )
        ).rows[0].blocked
        if (blocked) break
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
      assert.equal(
        blocked,
        true,
        'Learner write must wait for the classroom lock',
      )
      assert.equal(settled, false)
      await sql.query('commit')
      const response = await late
      assert.ifError(response.error)
      assert.equal(response.data.ok, false)
      assert.equal(response.data.error, 'ATTEMPT_FINALIZED')
    } finally {
      await sql.query('rollback')
      await observer.end()
      await late
    }
    const result = await ok(learner, 'get_attempt_result', {
      p_attempt_id: starts[0].attempt_id,
    })
    assert.equal(result.score_10, 10)
    assert.equal(result.review_available, false)
    assert.ok(!('items' in result))
    const denied = await ok(learner, 'join_class', { p_code: code })
    assert.equal(denied.error, 'CLASS_MEMBER_REMOVED')
    await ok(author, 'set_class_member_status', {
      p_class_id: classroom,
      p_user_id: learnerId,
      p_status: 'active',
    })
    assert.ok(
      (
        await learner.rpc('get_assignment_detail', {
          p_assignment_id: assignment,
        })
      ).error,
    )
    await ok(author, 'add_assignment_members', {
      p_assignment_id: assignment,
      p_member_ids: [learnerId],
    })
    const grades = await ok(author, 'get_assignment_results', {
      p_assignment_id: assignment,
    })
    assert.equal(grades.completed_count, 1)
    assert.equal(grades.items[0].best_score, 10)
    assert.ok(
      (
        await other.rpc('get_assignment_attempts', {
          p_assignment_id: assignment,
          p_user_id: learnerId,
        })
      ).error,
    )
    assert.ok(
      (await learner.schema('private').from('class_members').select('*')).error,
    )
  } finally {
    if (connected) await sql.query('rollback')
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
        const classes = (
          await sql.query(
            'select id from private.classes where teacher_id=any($1::uuid[])',
            [ids],
          )
        ).rows.map((r) => r.id)
        const assignments = (
          await sql.query(
            'select id from private.assignments where class_id=any($1::uuid[])',
            [classes],
          )
        ).rows.map((r) => r.id)
        await sql.query(
          'delete from private.assignment_members where assignment_id=any($1::uuid[])',
          [assignments],
        )
        await sql.query(
          'delete from private.assignments where id=any($1::uuid[])',
          [assignments],
        )
        for (const table of ['class_join_codes', 'class_members'])
          await sql.query(
            `delete from private.${table} where class_id=any($1::uuid[])`,
            [classes],
          )
        await sql.query(
          'delete from private.classes where id=any($1::uuid[])',
          [classes],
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
