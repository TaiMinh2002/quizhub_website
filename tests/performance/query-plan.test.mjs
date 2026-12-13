import { test } from 'node:test'
import assert from 'node:assert/strict'
import { examFixture, author, learner } from '../db/exam-fixture.mjs'
test('Moderation queue uses its status/date index on a 4,000-report synthetic fixture', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz()
    await f.identity(null, 'postgres')
    await f.db.query(
      "insert into private.reports(reporter_id,target_type,quiz_id,reason,status,created_at) select $1,'quiz',$2,'other',case when n%4=0 then 'open' else 'resolved' end,clock_timestamp()-make_interval(secs=>n) from generate_series(1,4000)n",
      [learner, q.id],
    )
    await f.db.exec('analyze private.reports')
    const plan = (
      await f.db.query(
        "explain (analyze,buffers,format json) select id,target_type from private.reports where status='open' order by created_at,id limit 24",
      )
    ).rows[0]['QUERY PLAN'][0]
    assert.ok(JSON.stringify(plan).includes('reports_queue'))
    assert.equal(plan.Plan['Actual Rows'], 24)
    assert.ok(!JSON.stringify(plan).includes('Seq Scan'))
    await f.identity(author)
  } finally {
    await f.db.close()
  }
})
