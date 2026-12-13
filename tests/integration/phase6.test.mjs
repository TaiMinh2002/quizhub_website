import { test } from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { randomUUID } from 'node:crypto'
import { withLocalSupabase } from '../helpers/local-supabase.mjs'
test('Supabase Phase 6: staff JWT scope, hide/unhide cutoff, report audit and persistent suspension', async () =>
  withLocalSupabase(async ({ account, quiz, rpc, sql, anon, dbUrl }) => {
    const author = await account(),
      learner = await account(),
      mod = await account('moderator'),
      admin = await account('admin'),
      q = await quiz(author.client, 1, {
        max_attempts: 3,
        review_policy: 'immediate',
      })
    const started = await rpc(learner.client, 'start_attempt', {
        p_quiz_id: q.id,
        p_client_request_id: randomUUID(),
      }),
      p = await rpc(learner.client, 'get_attempt', {
        p_attempt_id: started.attempt_id,
      })
    const saved = await rpc(learner.client, 'save_attempt_answers', {
      p_attempt_id: started.attempt_id,
      p_expected_revision: p.revision,
      p_changes: [
        {
          attempt_item_id: p.items[0].id,
          response: { value: false },
          flagged: false,
        },
      ],
    })
    const report = await rpc(learner.client, 'create_report', {
      p_quiz_id: q.id,
      p_reason: 'inappropriate',
      p_details: 'Test report',
    })
    assert.ok((await learner.client.rpc('list_admin_reports')).error)
    assert.ok((await mod.client.rpc('get_platform_usage')).error)
    assert.ok(
      (await mod.client.rpc('get_my_quiz_editor', { p_quiz_id: q.id })).error,
    )
    await sql.query('begin')
    const pid = (await sql.query('select pg_backend_pid() as pid')).rows[0].pid
    await sql.query("select set_config('request.jwt.claim.sub',$1,true)", [
      mod.id,
    ])
    await sql.query('set local role authenticated')
    await sql.query(
      "select public.moderate_quiz($1,'hidden','Local transaction hide','visible')",
      [q.id],
    )
    const late = learner.client
      .rpc('save_attempt_answers', {
        p_attempt_id: started.attempt_id,
        p_expected_revision: saved.revision,
        p_changes: [
          {
            attempt_item_id: p.items[0].id,
            response: { value: true },
            flagged: false,
          },
        ],
      })
      .then((result) => result) // Supabase RPC builders are lazy; start the request before observing its lock.
    const observer = new pg.Client({ connectionString: dbUrl })
    await observer.connect()
    try {
      let blocked = false
      for (let n = 0; n < 40; n++) {
        blocked = (
          await observer.query(
            "select exists(select 1 from pg_stat_activity where $1=any(pg_blocking_pids(pid)) and query like '%save_attempt_answers%') as blocked",
            [pid],
          )
        ).rows[0].blocked
        if (blocked) break
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
      assert.equal(
        blocked,
        true,
        'Learner save must wait for hide commit, not read the previous visible state.',
      )
      await sql.query('commit')
      const response = await late
      assert.ifError(response.error)
      assert.equal(response.data.error, 'ATTEMPT_REVOKED')
      assert.equal(response.data.score_10, 10)
    } finally {
      await sql.query('rollback')
      await observer.end()
      await late
    }
    assert.ok((await anon.rpc('get_quiz_detail', { p_quiz_id: q.id })).error)
    await rpc(mod.client, 'moderate_quiz', {
      p_quiz_id: q.id,
      p_status: 'visible',
      p_reason: 'Local correction accepted',
      p_expected_status: 'hidden',
    })
    const gap = await rpc(learner.client, 'start_attempt', {
      p_quiz_id: q.id,
      p_client_request_id: randomUUID(),
    })
    await rpc(mod.client, 'moderate_quiz', {
      p_quiz_id: q.id,
      p_status: 'hidden',
      p_reason: 'Second visibility test',
      p_expected_status: 'visible',
    })
    await rpc(mod.client, 'moderate_quiz', {
      p_quiz_id: q.id,
      p_status: 'visible',
      p_reason: 'Second correction accepted',
      p_expected_status: 'hidden',
    })
    assert.equal(
      (
        await rpc(learner.client, 'get_attempt', {
          p_attempt_id: gap.attempt_id,
        })
      ).status,
      'expired',
    )
    await rpc(mod.client, 'resolve_report', {
      p_report_id: report,
      p_status: 'resolved',
      p_resolution: 'Local test resolved',
      p_expected_status: 'open',
    })
    assert.equal(
      (await rpc(learner.client, 'list_my_reports'))[0].status,
      'resolved',
    )
    assert.ok(
      (await rpc(mod.client, 'list_moderation_audit')).some(
        (x) => x.action === 'moderate_quiz',
      ),
    )
    const next = await rpc(learner.client, 'start_attempt', {
      p_quiz_id: q.id,
      p_client_request_id: randomUUID(),
    })
    await rpc(admin.client, 'admin_set_user_status', {
      p_user_id: learner.id,
      p_status: 'suspended',
    })
    await rpc(admin.client, 'admin_set_user_status', {
      p_user_id: learner.id,
      p_status: 'active',
    })
    assert.equal(
      (
        await rpc(learner.client, 'get_attempt', {
          p_attempt_id: next.attempt_id,
        })
      ).status,
      'expired',
    )
    assert.ok(
      (
        await learner.client
          .schema('private')
          .from('actor_revocations')
          .select('*')
      ).error,
    )
    const count = await sql.query(
      'select count(*)::integer as count from private.quiz_restrictions where quiz_id=$1',
      [q.id],
    )
    assert.equal(count.rows[0].count, 2)
  }))
