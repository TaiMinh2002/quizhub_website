import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { writeFile, mkdir } from 'node:fs/promises'
import { withLocalSupabase } from '../tests/helpers/local-supabase.mjs'
// Local disposable stack only. Exactly 20 users / 40 questions, no unbounded traffic.
await withLocalSupabase(async ({ account, quiz, rpc, sql }) => {
  const author = await account(),
    q = await quiz(author.client, 40),
    users = []
  for (let i = 0; i < 20; i++) users.push(await account())
  const timings = { start: [], save: [], submit: [] },
    errors = []
  async function timed(client, name, params, bucket) {
    const t = performance.now()
    try {
      return await rpc(client, name, params)
    } finally {
      timings[bucket].push(performance.now() - t)
    }
  }
  await Promise.all(
    users.map(async (user, index) => {
      await new Promise((r) => setTimeout(r, index * 75))
      try {
        const a = await timed(
          user.client,
          'start_attempt',
          { p_quiz_id: q.id, p_client_request_id: randomUUID() },
          'start',
        )
        assert.ok(a.attempt_id)
        const p = await rpc(user.client, 'get_attempt', {
          p_attempt_id: a.attempt_id,
        })
        assert.equal(p.items.length, 40)
        const saved = await timed(
          user.client,
          'save_attempt_answers',
          {
            p_attempt_id: a.attempt_id,
            p_expected_revision: p.revision,
            p_changes: p.items.map((i) => ({
              attempt_item_id: i.id,
              response: { value: false },
              flagged: false,
            })),
          },
          'save',
        )
        assert.equal(saved.ok, true)
        const result = await timed(
          user.client,
          'submit_attempt',
          {
            p_attempt_id: a.attempt_id,
            p_expected_revision: saved.revision,
            p_final_changes: [],
          },
          'submit',
        )
        assert.equal(result.score_10, 10)
        assert.ok(!('correct_count' in result))
      } catch (e) {
        errors.push({ user: index, message: e.code || e.message })
      }
    }),
  )
  const results = (
    await sql.query(
      "select count(*)::int as attempts,count(*) filter(where status='submitted' and score_10=10)::int as correct from private.quiz_attempts where quiz_id=$1",
      [q.id],
    )
  ).rows[0]
  const report = {
    users: 20,
    questions: 40,
    results,
    errors: errorSummary(errors),
    rpc: Object.fromEntries(
      Object.entries(timings).map(([name, values]) => [
        name,
        {
          count: values.length,
          p95_ms: Math.round(
            values.sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1] ||
              0,
          ),
        },
      ]),
    ),
  }
  await mkdir('artifacts', { recursive: true })
  await writeFile('artifacts/load-local.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report))
  assert.equal(errors.length, 0)
  assert.equal(results.attempts, 20)
  assert.equal(results.correct, 20)
  assert.ok(
    Object.values(report.rpc).every((r) => r.p95_ms < 2000),
    'Local p95 target 2,000ms was not met; inspect artifacts/load-local.json.',
  )
})
function errorSummary(errors) {
  return errors.map((e) => ({
    user: e.user,
    error: String(e.message).slice(0, 120),
  }))
}
