import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { examFixture, author, learner, other } from './exam-fixture.mjs'
async function teacher(f, id = author) {
  await f.identity(null, 'postgres')
  await f.db.query("update public.profiles set role='teacher' where id=$1", [
    id,
  ])
  await f.identity(id)
}
async function classroom(f) {
  await teacher(f)
  const id = await f.rpc('create_class', ['Class A', 'Original class'])
  const code = await f.rpc('rotate_class_code', [id])
  await f.identity(learner)
  assert.equal((await f.rpc('join_class', [code])).class_id, id)
  return { id, code }
}
async function assignment(
  f,
  c,
  q,
  users = null,
  close = new Date(Date.now() + 1800000).toISOString(),
) {
  await f.identity(author)
  return f.rpc('create_assignment', [
    c.id,
    q.version_id,
    'Homework',
    null,
    close,
    users,
  ])
}
async function submit(f, id, correct = false) {
  const a = await f.rpc('get_attempt', [id])
  return f.rpc('submit_attempt', [
    id,
    a.revision,
    a.items.map((i) => ({
      attempt_item_id: i.id,
      response:
        i.type === 'true_false' ? { value: correct ? false : true } : null,
      flagged: false,
    })),
  ])
}
test('Phase 5 class ownership, code rotation, roster privacy, removed join and explicit assignment snapshot', async () => {
  const f = await examFixture()
  try {
    await f.identity(learner)
    await assert.rejects(f.rpc('create_class', ['No teacher']), /FORBIDDEN/)
    const q = await f.quiz({ visibility: 'private' }),
      c = await classroom(f)
    assert.equal((await f.rpc('get_class_detail', [c.id])).roster.length, 0)
    await teacher(f, other)
    await assert.rejects(f.rpc('get_class_detail', [c.id]), /NOT_FOUND/)
    await assert.rejects(
      f.rpc('update_class', [c.id, 'Not mine', '', 1]),
      /NOT_FOUND/,
    )
    const a = await assignment(f, c, q, [learner])
    assert.equal(
      (await f.rpc('list_class_assignments', [c.id]))[0].summary.assigned_count,
      1,
    )
    await f.identity(learner)
    assert.equal(
      (await f.rpc('list_class_assignments', [c.id]))[0].summary,
      null,
    )
    await f.identity(other)
    await f.rpc('join_class', [c.code])
    assert.equal((await f.rpc('list_class_assignments', [c.id])).length, 0)
    await assert.rejects(f.rpc('get_assignment_detail', [a]), /NOT_FOUND/)
    await f.identity(author)
    await f.rpc('add_assignment_members', [a, [other]])
    await f.identity(other)
    assert.equal((await f.rpc('list_class_assignments', [c.id])).length, 1)
    await f.identity(author)
    const newCode = await f.rpc('rotate_class_code', [c.id])
    assert.notEqual(c.code, newCode)
    await f.identity(learner)
    assert.equal(
      (await f.rpc('join_class', [c.code])).error,
      'INVALID_OR_EXPIRED_CODE',
    )
    assert.equal((await f.rpc('list_my_classes')).length, 1)
    await f.identity(author)
    await f.rpc('set_class_member_status', [c.id, learner, 'removed'])
    await f.identity(learner)
    assert.equal(
      (await f.rpc('join_class', [newCode])).error,
      'CLASS_MEMBER_REMOVED',
    )
    await assert.rejects(f.rpc('get_class_detail', [c.id]), /NOT_FOUND/)
    await f.identity(author)
    await f.rpc('set_class_member_status', [c.id, learner, 'active'])
    await f.identity(learner)
    assert.equal((await f.rpc('get_class_detail', [c.id])).roster.length, 0)
    await assert.rejects(f.rpc('get_assignment_detail', [a]), /NOT_FOUND/)
    await f.identity(author)
    await f.rpc('add_assignment_members', [a, [learner]])
    await f.identity(learner)
    assert.equal(
      (await f.rpc('get_assignment_detail', [a])).version_id,
      q.version_id,
    )
    await f.identity(null, 'postgres')
    await f.db.query("update public.profiles set role='admin' where id=$1", [
      author,
    ])
    await f.identity(author)
    await assert.rejects(f.rpc('get_assignment_results', [a]), /FORBIDDEN/)
    await assert.rejects(
      f.db.query('select * from private.classes'),
      /permission denied/,
    )
  } finally {
    await f.db.close()
  }
})
test('Phase 5 pinned private version, separate scopes/receipts, class cutoff cannot release keys early, cancel permits ongoing', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({
        visibility: 'private',
        max_attempts: 2,
        review_policy: 'after_close',
        closes_at: new Date(Date.now() + 3600000).toISOString(),
        leaderboard_enabled: true,
      }),
      c = await classroom(f),
      a = await assignment(f, c, q)
    await f.identity(learner)
    const request = randomUUID(),
      started = await f.rpc('start_attempt', [q.id, request, a])
    assert.ok(started.attempt_id)
    assert.equal(started.assignment_id, a)
    assert.equal(
      (await f.rpc('start_attempt', [q.id, randomUUID()])).error,
      'NOT_FOUND',
    )
    await assert.rejects(
      f.rpc('start_attempt', [q.id, request]),
      /REQUEST_ID_REUSED/,
    )
    assert.ok(
      Date.parse(started.deadline_at) < Date.parse(started.review_release_at),
    )
    await f.identity(author)
    const editor = await f.rpc('get_my_quiz_editor', [q.id])
    const rev = await f.rpc('save_quiz_draft', [
      q.id,
      { ...editor.config, title: 'New version', visibility: 'public' },
      editor.items.map((i) => ({ question_id: i.id })),
      editor.revision,
    ])
    await f.rpc('publish_quiz', [q.id, rev])
    await f.identity(learner)
    assert.equal(
      (await f.rpc('get_assignment_detail', [a])).version_id,
      q.version_id,
    )
    const free = await f.rpc('start_attempt', [q.id, randomUUID()])
    assert.notEqual(free.attempt_id, started.attempt_id)
    assert.equal(free.version_no, 2)
    assert.equal(
      (await f.rpc('get_quiz_detail', [q.id])).resumable_attempt_id,
      free.attempt_id,
    )
    await f.identity(author)
    await f.rpc('cancel_assignment', [a])
    await f.identity(learner)
    assert.equal(
      (await f.rpc('start_attempt', [q.id, randomUUID(), a])).attempt_id,
      started.attempt_id,
    )
    const result = await submit(f, started.attempt_id)
    assert.equal(result.review_available, false)
    assert.ok(!('correct_count' in result))
    assert.equal(
      (await f.rpc('get_leaderboard', [q.id, 0, 24, a])).reason,
      'LEADERBOARD_NOT_RELEASED',
    )
    assert.equal(
      (await f.rpc('start_attempt', [q.id, randomUUID(), a])).error,
      'ASSIGNMENT_CLOSED',
    )
    await f.identity(author)
    const grades = await f.rpc('get_assignment_results', [a])
    assert.equal(grades.assigned_count, 1)
    assert.equal(grades.items[0].attempt_count, 1)
    assert.equal(grades.items[0].best_score, 0)
    assert.equal(grades.completed_count, 1)
    await f.identity(learner)
    assert.equal(
      (await f.rpc('get_attempt', [free.attempt_id])).status,
      'in_progress',
    )
    await f.identity(author)
    await f.rpc('archive_class', [c.id])
    await assert.rejects(f.rpc('rotate_class_code', [c.id]), /CLASS_ARCHIVED/)
  } finally {
    await f.db.close()
  }
})
test('Phase 5 removal finalizes committed answers, restore cannot revive old attempts, gradebook separates no result/zero and filters own roster', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({ max_attempts: 3, leaderboard_enabled: true }),
      c = await classroom(f)
    await f.identity(other)
    await f.rpc('join_class', [c.code])
    const a = await assignment(f, c, q)
    await f.identity(learner)
    const s = await f.rpc('start_attempt', [q.id, randomUUID(), a])
    const payload = await f.rpc('get_attempt', [s.attempt_id])
    const bool = payload.items.find((i) => i.type === 'true_false')
    await f.rpc('save_attempt_answers', [
      s.attempt_id,
      payload.revision,
      [
        {
          attempt_item_id: bool.id,
          response: { value: false },
          flagged: false,
        },
      ],
    ])
    await f.identity(author)
    let grades = await f.rpc('get_assignment_results', [a])
    assert.equal(grades.assigned_count, 2)
    assert.equal(grades.not_started_count, 1)
    assert.equal(grades.average_score, null)
    assert.equal(grades.items.find((r) => r.user_id === other).best_score, null)
    await f.rpc('set_class_member_status', [c.id, learner, 'removed'])
    await f.identity(learner)
    const removed = await f.rpc('get_attempt_result', [s.attempt_id])
    assert.equal(removed.score_10, 1)
    assert.equal(removed.status, 'expired')
    assert.equal(
      (await f.rpc('submit_attempt', [s.attempt_id, 999, []])).score_10,
      1,
    )
    await f.identity(author)
    grades = await f.rpc('get_assignment_results', [a])
    assert.equal(grades.assigned_count, 1)
    assert.equal(grades.items.length, 1)
    assert.equal(grades.average_score, null)
    const all = await f.rpc('get_assignment_results', [
      a,
      0,
      24,
      null,
      '',
      true,
    ])
    assert.equal(all.items.length, 2)
    assert.equal(
      all.items.find((r) => r.user_id === learner).membership_active,
      false,
    )
    await f.rpc('set_class_member_status', [c.id, learner, 'active'])
    await f.rpc('add_assignment_members', [a, [learner]])
    await f.identity(learner)
    const next = await f.rpc('start_attempt', [q.id, randomUUID(), a])
    assert.notEqual(next.attempt_id, s.attempt_id)
    await submit(f, next.attempt_id)
    await f.rpc('update_my_profile', ['Learner opted', true])
    assert.equal(
      (await f.rpc('get_leaderboard', [q.id, 0, 24, a])).items.length,
      1,
    )
    await f.identity(other)
    const zero = await f.rpc('start_attempt', [q.id, randomUUID(), a])
    await submit(f, zero.attempt_id)
    await f.identity(author)
    grades = await f.rpc('get_assignment_results', [a])
    assert.equal(grades.completed_count, 2)
    assert.equal(grades.average_score, 0.5)
    assert.equal(grades.completion_rate, 100)
    assert.equal(grades.items.find((r) => r.user_id === learner).best_score, 1)
    assert.equal(
      grades.items.find((r) => r.user_id === learner).attempt_count,
      2,
    )
    assert.equal(grades.items.find((r) => r.user_id === other).best_score, 0)
    assert.equal(
      (await f.rpc('get_assignment_results', [a, 0, 1, 'completed', 'Learner']))
        .items.length,
      1,
    )
    await f.identity(other)
    await assert.rejects(f.rpc('get_assignment_results', [a]), /FORBIDDEN/)
    await assert.rejects(
      f.rpc('get_attempt_result', [s.attempt_id]),
      /NOT_FOUND/,
    )
  } finally {
    await f.db.close()
  }
})
test('Phase 5 teacher lazy finalization, immutable assignment window, archived ongoing and unauthorized results', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({
        review_policy: 'after_close',
        closes_at: new Date(Date.now() + 3600000).toISOString(),
        leaderboard_enabled: true,
      }),
      c = await classroom(f),
      a = await assignment(f, c, q)
    await f.identity(learner)
    assert.equal((await f.rpc('get_assignment_attempts', [a])).items.length, 0)
    const started = await f.rpc('start_attempt', [q.id, randomUUID(), a])
    await f.identity(null, 'postgres')
    await f.db.query(
      "update private.quiz_attempts set started_at=clock_timestamp()-interval '10 minute',deadline_at=clock_timestamp()-interval '1 second' where id=$1",
      [started.attempt_id],
    )
    await assert.rejects(
      f.db.query(
        "update private.assignments set closes_at=closes_at+interval '1 day' where id=$1",
        [a],
      ),
      /IMMUTABLE_ASSIGNMENT/,
    )
    await f.identity(author)
    const grade = await f.rpc('get_assignment_results', [a])
    assert.equal(grade.pending_finalization, 0)
    assert.equal(grade.completed_count, 1)
    assert.equal(grade.average_score, 0)
    assert.equal(grade.items[0].best_score, 0)
    assert.equal(
      (await f.rpc('get_assignment_attempts', [a, learner])).items[0].status,
      'expired',
    )
    await f.identity(learner)
    const result = await f.rpc('get_attempt_result', [started.attempt_id])
    assert.equal(result.review_available, false)
    assert.ok(!('items' in result))
    assert.equal(
      (await f.rpc('get_leaderboard', [q.id, 0, 24, a])).available,
      false,
    )
    const b = await assignment(f, c, q),
      unstarted = await assignment(f, c, q)
    await f.identity(learner)
    const ongoing = await f.rpc('start_attempt', [q.id, randomUUID(), b])
    await f.identity(author)
    await f.rpc('archive_class', [c.id])
    await f.identity(learner)
    assert.equal(
      (await f.rpc('get_attempt', [ongoing.attempt_id])).status,
      'in_progress',
    )
    assert.equal(
      (await f.rpc('start_attempt', [q.id, randomUUID(), unstarted])).error,
      'ASSIGNMENT_CLOSED',
    )
    await submit(f, ongoing.attempt_id)
    await teacher(f, other)
    await assert.rejects(f.rpc('get_assignment_results', [a]), /NOT_FOUND/)
    await assert.rejects(
      f.rpc('get_assignment_attempts', [a, learner]),
      /NOT_FOUND/,
    )
    await f.identity(null, 'anon')
    await assert.rejects(
      f.rpc('get_assignment_results', [a]),
      /permission denied/,
    )
    await assert.rejects(
      f.rpc('get_leaderboard', [q.id, 0, 24, a]),
      /AUTH_REQUIRED/,
    )
  } finally {
    await f.db.close()
  }
})
