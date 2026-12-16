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

test('teacher submission review is scoped to a submitted attempt and returns stored grades without keys', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({
      visibility: 'public',
      review_policy: 'after_close',
      closes_at: new Date(Date.now() + 3600000).toISOString(),
      shuffle_questions: false,
    })
    const c = await classroom(f)
    const a = await assignment(f, c, q)
    const another = await assignment(f, c, q)
    await f.identity(learner)
    const started = await f.rpc('start_attempt', [q.id, randomUUID(), a])
    const free = await f.rpc('start_attempt', [q.id, randomUUID(), null])
    const args = [c.id, a, started.attempt_id]
    await submit(f, free.attempt_id, true)
    await f.identity(author)
    await assert.rejects(f.rpc('get_assignment_submission', args), /NOT_FOUND/)
    await assert.rejects(
      f.rpc('get_assignment_submission', [c.id, a, free.attempt_id]),
      /NOT_FOUND/,
    )
    await f.identity(learner)
    const payload = await f.rpc('get_attempt', [started.attempt_id])
    const result = await f.rpc('submit_attempt', [
      started.attempt_id,
      payload.revision,
      payload.items.map((item) => ({
        attempt_item_id: item.id,
        flagged: false,
        response:
          item.type === 'true_false'
            ? { value: false }
            : item.type === 'fill_blank'
              ? { text: 'Sai' }
              : null,
      })),
    ])
    assert.equal(result.score_10, 1)
    assert.equal(
      (await f.rpc('get_attempt_result', [started.attempt_id]))
        .review_available,
      false,
    )
    await assert.rejects(f.rpc('get_assignment_submission', args), /FORBIDDEN/)
    await f.identity(null, 'anon')
    await assert.rejects(
      f.rpc('get_assignment_submission', args),
      /permission denied/,
    )
    await teacher(f, other)
    await assert.rejects(f.rpc('get_assignment_submission', args), /NOT_FOUND/)
    const otherClass = await f.rpc('create_class', ['Other class', ''])
    await f.identity(author)
    await assert.rejects(
      f.rpc('get_assignment_submission', [c.id, another, started.attempt_id]),
      /NOT_FOUND/,
    )
    await assert.rejects(
      f.rpc('get_assignment_submission', [otherClass, a, started.attempt_id]),
      /NOT_FOUND/,
    )
    const review = await f.rpc('get_assignment_submission', args)
    assert.equal(review.assignment_title, 'Homework')
    assert.equal(review.version_no, 1)
    assert.equal(review.score_10, 1)
    assert.equal(review.raw_score, 1)
    assert.equal(review.max_score, 10)
    assert.deepEqual(
      review.items.map((i) => [
        i.id,
        i.response,
        i.is_correct,
        i.earned_points,
        i.points,
      ]),
      payload.items.map((i) => [
        i.id,
        i.type === 'true_false'
          ? { value: false }
          : i.type === 'fill_blank'
            ? { text: 'Sai' }
            : null,
        i.type === 'true_false' ? true : i.type === 'fill_blank' ? false : null,
        i.type === 'true_false' ? 1 : 0,
        i.points,
      ]),
    )
    assert.doesNotMatch(
      JSON.stringify(review),
      /answer_key|explanation|access_token|user_id/,
    )
    await f.identity(null, 'postgres')
    await f.db.query(
      "update public.quizzes set moderation_status='hidden' where id=$1",
      [q.id],
    )
    await f.identity(author)
    await assert.rejects(f.rpc('get_assignment_submission', args), /NOT_FOUND/)
    await f.identity(null, 'postgres')
    await f.db.query("update public.profiles set role='admin' where id=$1", [
      author,
    ])
    await f.identity(author)
    await assert.rejects(f.rpc('get_assignment_submission', args), /FORBIDDEN/)
  } finally {
    await f.db.close()
  }
})

test('teacher feedback is revisioned and only opens to the learner under the pinned review policy', async () => {
  const f = await examFixture()
  try {
    const c = await classroom(f)
    for (const policy of ['immediate', 'after_close', 'score_only']) {
      const q = await f.quiz({
        visibility: 'private',
        review_policy: policy,
        closes_at:
          policy === 'after_close'
            ? new Date(Date.now() + 3600000).toISOString()
            : null,
      })
      const a = await assignment(f, c, q)
      await f.identity(learner)
      const { attempt_id: id } = await f.rpc('start_attempt', [
        q.id,
        randomUUID(),
        a,
      ])
      const args = [c.id, a, id]
      const payload = await f.rpc('get_attempt', [id])
      const item = payload.items[0].id
      await f.identity(author)
      await assert.rejects(
        f.rpc('save_assignment_feedback', [...args, 0, 'Early', {}]),
        /NOT_FOUND/,
      )
      await f.identity(learner)
      await submit(f, id, true)

      const comments = { [item]: 'Check the sign.' }
      const update = [...args, 0, 'Good start.', comments]
      await assert.rejects(
        f.rpc('save_assignment_feedback', update),
        /FORBIDDEN/,
      )
      await assert.rejects(
        f.db.query('select * from private.assignment_feedback'),
        /permission denied/,
      )
      await teacher(f, other)
      await assert.rejects(
        f.rpc('save_assignment_feedback', update),
        /NOT_FOUND/,
      )
      await f.identity(author)
      await assert.rejects(
        f.rpc('save_assignment_feedback', [
          ...args,
          0,
          'No',
          { [randomUUID()]: 'Wrong item' },
        ]),
        /VALIDATION_ERROR/,
      )
      await assert.rejects(
        f.rpc('save_assignment_feedback', [...args, 0, 'No', { [item]: 7 }]),
        /VALIDATION_ERROR/,
      )
      assert.equal(await f.rpc('save_assignment_feedback', update), 1)
      assert.equal(await f.rpc('save_assignment_feedback', update), 1)
      await assert.rejects(
        f.rpc('save_assignment_feedback', [...args, 0, 'Stale edit', {}]),
        /REVISION_CONFLICT/,
      )
      const saved = (await f.rpc('get_assignment_submission', args)).feedback
      assert.deepEqual(saved, {
        revision: 1,
        general_comment: 'Good start.',
        item_comments: comments,
      })

      await f.identity(other)
      await assert.rejects(f.rpc('get_attempt_result', [id]), /NOT_FOUND/)
      await f.identity(learner)
      const result = await f.rpc('get_attempt_result', [id])
      if (policy === 'immediate') {
        assert.deepEqual(result.teacher_feedback, {
          general_comment: 'Good start.',
          item_comments: comments,
        })
        await f.identity(author)
        assert.equal(
          await f.rpc('save_assignment_feedback', [
            ...args,
            1,
            '  ',
            { [item]: '\n ' },
          ]),
          2,
        )
        await f.identity(learner)
        const cleared = await f.rpc('get_attempt_result', [id])
        assert.equal(cleared.teacher_feedback, undefined)
        assert.equal(cleared.score_10, result.score_10)
      } else {
        assert.equal(result.teacher_feedback, undefined)
        assert.equal(result.items, undefined)
      }
    }
  } finally {
    await f.db.close()
  }
})

test('class notifications are per recipient and follow feedback release and revisions', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({
      visibility: 'private',
      max_attempts: 1,
      review_policy: 'after_close',
      closes_at: new Date(Date.now() + 3600000).toISOString(),
    })
    const c = await classroom(f)
    const a = await assignment(f, c, q, [learner])
    const list = () => f.rpc('list_student_notifications')
    const mark = (n) => f.rpc('read_student_notification', [n.id, n.revision])
    await f.identity(learner)
    const first = await list()
    assert.equal(first.unread_count, 1)
    assert.equal(first.total, 1)
    const notice = first.items[0]
    assert.equal(notice.class_id, c.id)
    assert.equal(notice.assignment_id, a)
    assert.equal(notice.attempt_id, null)
    assert.equal(await mark(notice), true)
    assert.equal((await list()).unread_count, 0)
    await f.identity(other)
    await f.rpc('join_class', [c.code])
    assert.equal((await list()).total, 0)
    assert.equal(await mark(notice), false)
    await f.identity(author)
    await f.rpc('add_assignment_members', [a, [other]])
    await f.identity(other)
    assert.equal((await list()).items[0].assignment_id, a)
    await f.identity(author)
    await f.rpc('set_class_member_status', [c.id, learner, 'removed'])
    await f.identity(learner)
    assert.equal((await list()).total, 0)
    await f.identity(author)
    await f.rpc('set_class_member_status', [c.id, learner, 'active'])
    await f.rpc('add_assignment_members', [a, [learner]])
    await f.identity(learner)
    assert.equal(await mark(notice), false)
    const restored = (await list()).items[0]
    assert.equal(restored.id, notice.id)
    assert.equal(restored.revision, notice.revision + 1)
    assert.equal(await mark(restored), true)

    const { attempt_id: id } = await f.rpc('start_attempt', [
      q.id,
      randomUUID(),
      a,
    ])
    await submit(f, id, true)
    await f.identity(author)
    await f.rpc('save_assignment_feedback', [
      c.id,
      a,
      id,
      0,
      'Practice more.',
      {},
    ])
    await f.identity(learner)
    assert.equal((await list()).unread_count, 0)
    await f.identity(other)
    assert.ok((await list()).items.every((n) => n.attempt_id === null))

    // Advance the two release timestamps only in the isolated SQL fixture.
    await f.identity(null, 'postgres')
    await f.db.query(
      "update private.quiz_attempts set review_release_at=clock_timestamp()-interval '1 second' where id=$1",
      [id],
    )
    await f.db.query(
      "update private.student_notifications set available_at=clock_timestamp()-interval '1 second' where attempt_id=$1",
      [id],
    )
    await f.identity(learner)
    const feedback = (await list()).items.find((n) => n.attempt_id === id)
    assert.equal(feedback.attempt_id, id)
    assert.equal(await mark(feedback), true)
    assert.equal((await list()).unread_count, 0)
    await assert.rejects(
      f.db.query('select * from private.student_notifications'),
      /permission denied/,
    )
    await f.identity(author)
    await f.rpc('save_assignment_feedback', [
      c.id,
      a,
      id,
      1,
      'Updated feedback.',
      {},
    ])
    await f.identity(learner)
    assert.equal(await mark(feedback), false)
    assert.equal((await list()).unread_count, 1)
    await f.identity(author)
    await f.rpc('save_assignment_feedback', [c.id, a, id, 2, '', {}])
    await f.rpc('cancel_assignment', [a])
    await f.identity(learner)
    assert.equal((await list()).total, 0)
    await f.identity(null, 'anon')
    await assert.rejects(list(), /permission denied/)
  } finally {
    await f.db.close()
  }
})

test('quiz authors see historical code submissions and only those submissions', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({ visibility: 'unlisted', max_attempts: null })
    const c = await classroom(f)
    const a = await assignment(f, c, q)
    const code = await f.rpc('rotate_quiz_code', [q.id])
    await f.identity(learner)
    assert.equal((await f.rpc('redeem_quiz_code', [code])).ok, true)
    const historical = await f.rpc('start_attempt', [q.id, randomUUID(), null])
    const expected = await submit(f, historical.attempt_id, true)
    const ongoing = await f.rpc('start_attempt', [q.id, randomUUID(), null])
    const assigned = await f.rpc('start_attempt', [q.id, randomUUID(), a])
    await submit(f, assigned.attempt_id, true)
    await assert.rejects(
      f.rpc('get_code_submission', [q.id, historical.attempt_id]),
      /NOT_FOUND/,
    )
    await f.identity(author)
    const own = await f.rpc('start_attempt', [q.id, randomUUID(), null])
    await submit(f, own.attempt_id, true)
    await f.rpc('rotate_quiz_code', [q.id])
    const editor = await f.rpc('get_my_quiz_editor', [q.id])
    const rev = await f.rpc('save_quiz_draft', [
      q.id,
      { ...editor.config, visibility: 'public' },
      editor.items.map((item) => ({ question_id: item.id })),
      editor.revision,
    ])
    await f.rpc('publish_quiz', [q.id, rev])
    await f.identity(other)
    const publicAttempt = await f.rpc('start_attempt', [
      q.id,
      randomUUID(),
      null,
    ])
    await submit(f, publicAttempt.attempt_id)
    await assert.rejects(f.rpc('list_code_submissions', [q.id]), /NOT_FOUND/)
    await assert.rejects(f.rpc('export_code_submissions', [q.id]), /NOT_FOUND/)
    await f.identity(author)
    const list = await f.rpc('list_code_submissions', [q.id])
    assert.equal(list.total, 1)
    assert.equal(list.items[0].attempt_id, historical.attempt_id)
    const codeStatsArgs = [q.id, null, null, null, null, null]
    const stats = await f.rpc('get_code_submission_stats', codeStatsArgs)
    assert.equal(stats.submission_count, 1)
    assert.equal(stats.average_score, expected.score_10)
    const exported = await f.rpc('export_code_submissions', [q.id])
    assert.equal(exported.length, 1)
    assert.deepEqual(exported[0], {
      attempt_id: historical.attempt_id,
      student_name: list.items[0].student_name,
      submitted_at: list.items[0].submitted_at,
      version_no: 1,
      score_10: expected.score_10,
      question_scores: [0, 0, 1, 0],
    })
    assert.deepEqual(
      await f.rpc('export_code_submissions', [
        q.id,
        exported[0].submitted_at,
        historical.attempt_id,
      ]),
      [],
    )
    await assert.rejects(
      f.rpc('export_code_submissions', [q.id, exported[0].submitted_at]),
      /VALIDATION_ERROR/,
    )

    await f.identity(null, 'postgres')
    await f.db.query(
      "update public.profiles set display_name = 'Đỗ Minh' where id = $1",
      [learner],
    )
    const stamp = (value) =>
      f.db.query(
        'update private.quiz_attempts set submitted_at = $1 where id = $2',
        [value, historical.attempt_id],
      )
    await stamp('2026-12-15T17:00:00Z')
    await f.identity(author)
    const withFilters = ['  DO   MINH  ', '2026-12-16', '2026-12-16']
    const filteredList = (filters) =>
      f.rpc('list_code_submissions', [q.id, 0, 24, ...filters])
    const filteredExport = (filters) =>
      f.rpc('export_code_submissions', [q.id, null, null, ...filters])
    assert.equal((await filteredList(withFilters)).total, 1)
    assert.equal(
      (await filteredExport(withFilters))[0].attempt_id,
      historical.attempt_id,
    )
    assert.equal(
      (await filteredList(['Khác', ...withFilters.slice(1)])).total,
      0,
    )
    assert.deepEqual(await filteredExport(['%', ...withFilters.slice(1)]), [])
    assert.deepEqual(await filteredExport([null, null, '2026-12-15']), [])
    assert.equal((await filteredList([null, '2026-12-16', null])).total, 1)
    await assert.rejects(
      filteredList([null, '2026-12-17', '2026-12-16']),
      /VALIDATION_ERROR/,
    )
    await f.identity(null, 'postgres')
    await stamp('2026-12-16T17:00:00Z')
    await f.identity(author)
    assert.equal((await filteredList(withFilters)).total, 0)
    assert.deepEqual(await filteredExport(withFilters), [])
    await f.identity(learner)
    await assert.rejects(filteredList(withFilters), /NOT_FOUND/)
    await assert.rejects(filteredExport(withFilters), /NOT_FOUND/)
    await f.identity(null, 'postgres')
    await stamp(exported[0].submitted_at)
    await f.identity(author)

    const detail = await f.rpc('get_code_submission', [
      q.id,
      historical.attempt_id,
    ])
    assert.equal(detail.version_no, 1)
    assert.equal(detail.score_10, expected.score_10)
    assert.equal(
      detail.items.find((item) => item.type === 'true_false').earned_points,
      1,
    )
    assert.doesNotMatch(
      JSON.stringify(detail),
      /answer_key|explanation|email|user_id/,
    )
    for (const { attempt_id } of [ongoing, assigned, own, publicAttempt]) {
      await assert.rejects(
        f.rpc('get_code_submission', [q.id, attempt_id]),
        /NOT_FOUND/,
      )
    }
    const answer = detail.items.find((item) => item.type === 'true_false')
    const comments = { [answer.id]: 'Cần xem lại phép tính.' }
    const feedback = [q.id, historical.attempt_id, 0, 'Tốt hơn rồi.', comments]
    await assert.rejects(
      f.rpc('save_code_feedback', [
        q.id,
        assigned.attempt_id,
        0,
        'Sai phạm vi',
        {},
      ]),
      /NOT_FOUND/,
    )
    await assert.rejects(
      f.rpc('save_code_feedback', [
        q.id,
        historical.attempt_id,
        0,
        '',
        { [randomUUID()]: 'Sai câu' },
      ]),
      /VALIDATION_ERROR/,
    )
    assert.equal(await f.rpc('save_code_feedback', feedback), 1)
    assert.equal(await f.rpc('save_code_feedback', feedback), 1)
    await assert.rejects(
      f.rpc('save_code_feedback', [...feedback.slice(0, 4), {}]),
      /REVISION_CONFLICT/,
    )
    const updated = await f.rpc('get_code_submission', [
      q.id,
      historical.attempt_id,
    ])
    assert.deepEqual(updated.feedback, {
      revision: 1,
      general_comment: 'Tốt hơn rồi.',
      item_comments: comments,
    })
    await f.identity(learner)
    await assert.rejects(f.rpc('save_code_feedback', feedback), /NOT_FOUND/)
    const learnerResult = await f.rpc('get_attempt_result', [
      historical.attempt_id,
    ])
    assert.deepEqual(learnerResult.teacher_feedback, {
      general_comment: 'Tốt hơn rồi.',
      item_comments: comments,
    })
    assert.equal(learnerResult.score_10, expected.score_10)
    const feed = await f.rpc('list_student_notifications')
    assert.equal(feed.unread_count, 2)
    const notice = feed.items.find(
      (n) => n.attempt_id === historical.attempt_id,
    )
    assert.equal(notice.assignment_title, editor.config.title)
    assert.equal(notice.assignment_id, null)
    assert.equal(notice.class_name, null)
    assert.equal(
      await f.rpc('read_student_notification', [notice.id, notice.revision]),
      true,
    )
    assert.equal((await f.rpc('list_student_notifications')).unread_count, 1)
    await f.identity(other)
    assert.equal((await f.rpc('list_student_notifications')).total, 0)
    assert.equal(
      await f.rpc('read_student_notification', [notice.id, notice.revision]),
      false,
    )
    await assert.rejects(
      f.rpc('get_attempt_result', [historical.attempt_id]),
      /NOT_FOUND/,
    )
    await f.identity(author)
    assert.equal(
      await f.rpc('save_code_feedback', [
        q.id,
        historical.attempt_id,
        1,
        'Nhận xét mới',
        comments,
      ]),
      2,
    )
    await f.identity(learner)
    const revised = await f.rpc('list_student_notifications')
    assert.equal(revised.total, feed.total)
    assert.equal(revised.unread_count, 2)
    assert.equal(
      revised.items.find((n) => n.attempt_id === historical.attempt_id).id,
      notice.id,
    )
    assert.equal(
      await f.rpc('read_student_notification', [notice.id, notice.revision]),
      false,
    )
    await f.identity(author)
    assert.equal(
      await f.rpc('save_code_feedback', [
        q.id,
        historical.attempt_id,
        2,
        '',
        {},
      ]),
      3,
    )
    await f.identity(learner)
    assert.equal(
      (await f.rpc('get_attempt_result', [historical.attempt_id]))
        .teacher_feedback,
      undefined,
    )
    await f.identity(null, 'anon')
    await assert.rejects(
      f.rpc('list_code_submissions', [q.id]),
      /permission denied/,
    )
    await assert.rejects(
      f.rpc('export_code_submissions', [q.id]),
      /permission denied/,
    )
    await assert.rejects(
      f.rpc('get_code_submission_stats', codeStatsArgs),
      /permission denied/,
    )
  } finally {
    await f.db.close()
  }
})

test('code submission score ranges and all sort orders match cursor exports', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({ visibility: 'unlisted', max_attempts: null })
    const code = await f.rpc('rotate_quiz_code', [q.id])
    await f.identity(learner)
    assert.equal((await f.rpc('redeem_quiz_code', [code])).ok, true)
    const attempts = []
    for (const correct of [true, false, false]) {
      const { attempt_id: id } = await f.rpc('start_attempt', [
        q.id,
        randomUUID(),
        null,
      ])
      const { score_10: score } = await submit(f, id, correct)
      attempts.push({ id, score })
    }
    const [high, ...low] = attempts
    assert.deepEqual(
      low.map((entry) => entry.score),
      [0, 0],
    )
    await f.identity(null, 'postgres')
    await f.db.query(
      "update private.quiz_attempts set submitted_at = case when id = $1 then '2026-12-16T01:00:00Z'::timestamptz else '2026-12-16T02:00:00Z'::timestamptz end where quiz_id = $2",
      [high.id, q.id],
    )
    const lowIds = low
      .map((entry) => entry.id)
      .sort()
      .reverse()
    const orders = {
      submitted_desc: [...lowIds, high.id],
      submitted_asc: [high.id, ...lowIds],
      score_desc: [high.id, ...lowIds],
      score_asc: [...lowIds, high.id],
    }
    const filter = [null, '2026-12-16', '2026-12-16']
    const list = (sort, min = null, max = null, offset = 0, limit = 24) =>
      f.rpc('list_code_submissions', [
        q.id,
        offset,
        limit,
        ...filter,
        min,
        max,
        sort,
      ])
    const exportRows = (sort, min = null, max = null, cursor = null) =>
      f.rpc('export_code_submissions', [
        q.id,
        cursor?.submitted_at ?? null,
        cursor?.attempt_id ?? null,
        ...filter,
        min,
        max,
        sort,
        cursor?.score_10 ?? null,
      ])
    const ids = (entries) => entries.map((entry) => entry.attempt_id)
    const stats = (min = null, max = null, criteria = filter) =>
      f.rpc('get_code_submission_stats', [q.id, ...criteria, min, max])
    await f.identity(author)
    for (const [sort, expected] of Object.entries(orders)) {
      const { total, items } = await list(sort, null, null, 0, 1)
      assert.equal(total, 3)
      assert.deepEqual(ids(items), expected.slice(0, 1))
      assert.deepEqual(
        ids((await list(sort, null, null, 1, 2)).items),
        expected.slice(1),
      )
      const full = await exportRows(sort)
      assert.deepEqual(ids(full), expected)
      assert.deepEqual(
        ids(await exportRows(sort, null, null, full[0])),
        expected.slice(1),
      )
      assert.deepEqual(
        ids(await exportRows(sort, null, null, full[1])),
        expected.slice(2),
      )
    }
    assert.deepEqual(ids((await list('score_desc', 0, 0)).items), lowIds)
    assert.deepEqual(ids(await exportRows('score_desc', 0, 0)), lowIds)
    assert.deepEqual(ids(await exportRows('score_asc', high.score, 10)), [
      high.id,
    ])
    await assert.rejects(list('score_desc', 8, 2), /VALIDATION_ERROR/)
    await assert.rejects(exportRows('score_desc', null, 11), /VALIDATION_ERROR/)
    await assert.rejects(list('other'), /VALIDATION_ERROR/)
    const overall = await stats()
    assert.deepEqual(overall, {
      submission_count: 3,
      average_score: Math.round((high.score / 3) * 100) / 100,
      max_score: high.score,
      min_score: 0,
      versions: [
        {
          version_no: 1,
          submission_count: 3,
          questions: [
            { position: 1, correct_count: 0, correct_percent: 0 },
            { position: 2, correct_count: 0, correct_percent: 0 },
            { position: 3, correct_count: 1, correct_percent: 33.33 },
            { position: 4, correct_count: 0, correct_percent: 0 },
          ],
        },
      ],
    })
    const zeros = await stats(0, 0)
    assert.equal(zeros.submission_count, 2)
    assert.equal(zeros.average_score, 0)
    assert.equal(zeros.versions[0].questions[2].correct_percent, 0)
    assert.deepEqual(
      await stats(null, null, ['Unknown name', ...filter.slice(1)]),
      {
        submission_count: 0,
        average_score: null,
        max_score: null,
        min_score: null,
        versions: [],
      },
    )
    await assert.rejects(stats(8, 2), /VALIDATION_ERROR/)
    await f.identity(learner)
    await assert.rejects(list('score_desc'), /NOT_FOUND/)
    await assert.rejects(exportRows('score_desc'), /NOT_FOUND/)
    await assert.rejects(stats(), /NOT_FOUND/)

    await f.identity(author)
    const editor = await f.rpc('get_my_quiz_editor', [q.id])
    const revision = await f.rpc('save_quiz_draft', [
      q.id,
      editor.config,
      [...editor.items].reverse().map((item) => ({ question_id: item.id })),
      editor.revision,
    ])
    await f.rpc('publish_quiz', [q.id, revision])
    const nextCode = await f.rpc('rotate_quiz_code', [q.id])
    await f.identity(learner)
    assert.equal((await f.rpc('redeem_quiz_code', [nextCode])).ok, true)
    const next = await f.rpc('start_attempt', [q.id, randomUUID(), null])
    await submit(f, next.attempt_id, true)
    await f.identity(author)
    const allVersions = await stats(null, null, [null, null, null])
    assert.equal(allVersions.submission_count, 4)
    assert.deepEqual(
      allVersions.versions.map((version) => version.version_no),
      [2, 1],
    )
    assert.deepEqual(allVersions.versions[0].questions[1], {
      position: 2,
      correct_count: 1,
      correct_percent: 100,
    })
    assert.deepEqual(allVersions.versions[1], overall.versions[0])
  } finally {
    await f.db.close()
  }
})
