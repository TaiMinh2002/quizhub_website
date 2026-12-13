import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { examFixture, author, learner, other } from './exam-fixture.mjs'
function changes(payload, questions) {
  return payload.items.map((item) => {
    const source = questions.find((q) => q.type === item.type)
    const response =
      item.type === 'multiple_choice'
        ? { option_ids: [source.options[0].id] }
        : item.type === 'single_choice'
          ? source.answer_key
          : item.type === 'true_false'
            ? { value: false }
            : { text: '  HÀ  NỘI\t' }
    return {
      attempt_item_id: item.id,
      response,
      flagged: item.type === 'fill_blank',
    }
  })
}
function noSecrets(value) {
  for (const field of [
    'answer_key',
    'explanation',
    'is_correct',
    'earned_points',
    'key_snapshot',
    'correct_count',
    'wrong_count',
    'unanswered_count',
    'raw_score',
  ])
    assert.ok(!JSON.stringify(value).includes(`"${field}"`), `Leaked ${field}`)
}
test('Phase 3: safe payload, atomic revision saves, weighted grading and idempotency', async () => {
  const { db, identity, rpc, quiz } = await examFixture()
  try {
    const q = await quiz()
    await identity(learner)
    const request = randomUUID(),
      started = await rpc('start_attempt', [q.id, request]),
      id = started.attempt_id
    assert.equal((await rpc('start_attempt', [q.id, request])).attempt_id, id)
    const aliasRequest = randomUUID()
    assert.equal(
      (await rpc('start_attempt', [q.id, aliasRequest])).attempt_id,
      id,
    )
    const payload = await rpc('get_attempt', [id])
    noSecrets(payload)
    assert.equal(
      (await rpc('log_attempt_event', [id, 'tab_hidden'])).recorded,
      true,
    )
    assert.equal(
      (await rpc('log_attempt_event', [id, 'tab_hidden'])).recorded,
      false,
    )
    await assert.rejects(
      rpc('log_attempt_event', [id, 'clipboard']),
      /VALIDATION_ERROR/,
    )
    assert.equal(payload.items.length, 4)
    assert.equal(payload.groups.length, 1)
    assert.deepEqual((await rpc('get_attempt', [id])).items, payload.items)
    const grouped = payload.items.flatMap((item, i) =>
      item.group_id ? [i] : [],
    )
    assert.equal(grouped[1] - grouped[0], 1)
    const all = changes(payload, q.questions)
    await assert.rejects(
      rpc('save_attempt_answers', [
        id,
        payload.revision,
        [all[0], { ...all[1], score: 10 }],
      ]),
      /VALIDATION_ERROR/,
    )
    assert.equal((await rpc('get_attempt', [id])).revision, payload.revision)
    await assert.rejects(
      rpc('save_attempt_answers', [
        id,
        payload.revision,
        [{ ...all[0], attempt_item_id: randomUUID() }],
      ]),
      /INVALID_ATTEMPT_ITEM/,
    )
    const multi = all.find(
      (change) =>
        payload.items.find((item) => item.id === change.attempt_item_id)
          .type === 'multiple_choice',
    )
    await assert.rejects(
      rpc('save_attempt_answers', [
        id,
        payload.revision,
        [
          {
            ...multi,
            response: {
              option_ids: [
                multi.response.option_ids[0],
                multi.response.option_ids[0],
              ],
            },
          },
        ],
      ]),
      /VALIDATION_ERROR/,
    )
    const saved = await rpc('save_attempt_answers', [id, payload.revision, all])
    assert.equal(saved.ok, true)
    noSecrets(saved)
    await assert.rejects(
      rpc('save_attempt_answers', [id, payload.revision, all]),
      /REVISION_CONFLICT/,
    )
    await identity(author)
    const { id: sourceId, ...sourcePayload } = q.questions.find(
      (item) => item.type === 'true_false',
    )
    await rpc('save_question', [
      (await rpc('list_my_question_banks')).find(
        (bank) => bank.subject_id === q.config.subject_id,
      ).id,
      sourceId,
      { ...sourcePayload, answer_key: { value: true } },
      1,
    ])
    await rpc('publish_quiz', [q.id, q.revision])
    await identity(learner)
    const reloaded = await rpc('get_attempt', [id])
    assert.equal(reloaded.version_no, 1)
    assert.equal(
      reloaded.items.find((item) => item.type === 'true_false').response.value,
      false,
    )
    const result = await rpc('submit_attempt', [id, saved.revision, []])
    assert.equal(result.score_10, 7)
    assert.equal(result.correct_count, 3)
    assert.equal(result.wrong_count, 1)
    assert.equal(result.unanswered_count, 0)
    assert.equal(
      (await rpc('start_attempt', [q.id, aliasRequest])).attempt_id,
      id,
    )
    const repeated = await rpc('submit_attempt', [id, 0, [{ score: 999 }]])
    assert.equal(repeated.score_10, 7)
    assert.equal(repeated.revision, result.revision)
    const review = await rpc('get_attempt_result', [id])
    assert.equal(review.review_available, true)
    assert.equal(review.items.length, 4)
    assert.ok(review.items[0].answer_key)
    assert.equal(
      (await rpc('save_attempt_answers', [id, 0, all])).error,
      'ATTEMPT_FINALIZED',
    )
    assert.equal(
      (await rpc('start_attempt', [q.id, randomUUID()])).error,
      'ATTEMPT_LIMIT_REACHED',
    )
    await identity(other)
    await assert.rejects(rpc('get_attempt', [id]), /NOT_FOUND/)
    await assert.rejects(rpc('submit_attempt', [id, 1, []]), /NOT_FOUND/)
    await assert.rejects(
      db.query('select * from private.quiz_attempts'),
      /permission denied/,
    )
    await assert.rejects(
      db.query('update private.quiz_attempts set score_10=10'),
      /permission denied/,
    )
    await identity(null, 'anon')
    await assert.rejects(
      rpc('start_attempt', [q.id, randomUUID()]),
      /permission denied/,
    )
    await identity(learner)
    const q2 = await quiz()
    await identity(learner)
    await assert.rejects(
      rpc('start_attempt', [q2.id, request]),
      /REQUEST_ID_REUSED/,
    )
  } finally {
    await db.close()
  }
})
test('Phase 3: expired saves commit finalization, offline final changes are ignored, history finalizes lazily', async () => {
  const { db, identity, rpc, quiz } = await examFixture()
  try {
    const q = await quiz({
      mode: 'exam',
      duration_seconds: 60,
      max_attempts: 2,
    })
    await identity(learner)
    const first = await rpc('start_attempt', [q.id, randomUUID()]),
      payload = await rpc('get_attempt', [first.attempt_id]),
      answer = changes(payload, q.questions)[0]
    await rpc('save_attempt_answers', [
      first.attempt_id,
      payload.revision,
      [answer],
    ])
    await identity(null, 'postgres')
    await db.query(
      "update private.quiz_attempts set started_at=clock_timestamp()-interval '61 seconds',deadline_at=clock_timestamp()-interval '1 second' where id=$1",
      [first.attempt_id],
    )
    await identity(learner)
    const late = await rpc('save_attempt_answers', [
      first.attempt_id,
      0,
      [{ bad: true }],
    ])
    assert.equal(late.error, 'ATTEMPT_EXPIRED')
    assert.equal(late.status, 'expired')
    const result = await rpc('get_attempt_result', [first.attempt_id])
    assert.equal(result.unanswered_count, 3)
    assert.equal(result.duration_seconds, 60)
    const second = await rpc('start_attempt', [q.id, randomUUID()])
    assert.notEqual(second.attempt_id, first.attempt_id)
    await identity(null, 'postgres')
    await db.query(
      "update private.quiz_attempts set started_at=clock_timestamp()-interval '61 seconds',deadline_at=clock_timestamp()-interval '1 second' where id=$1",
      [second.attempt_id],
    )
    await identity(learner)
    // Start must commit lazy finalization even when the attempt limit prevents another start.
    assert.equal(
      (await rpc('start_attempt', [q.id, randomUUID()])).error,
      'ATTEMPT_LIMIT_REACHED',
    )
    const history = await rpc('list_my_attempts')
    assert.equal(history.items.length, 2)
    assert.ok(history.items.every((item) => item.status === 'expired'))
    const summary = await rpc('get_attempt_result', [second.attempt_id])
    assert.equal(summary.unanswered_count, 4)
    assert.equal(summary.score_10, 0)
    assert.equal(
      (
        await rpc('submit_attempt', [
          second.attempt_id,
          1,
          changes(payload, q.questions),
        ])
      ).score_10,
      0,
    )
  } finally {
    await db.close()
  }
})
test('Phase 3: score-only/delayed review do not leak fields, snapshots survive edits/rotation/archive, hide suppresses content', async () => {
  const { db, identity, rpc, quiz } = await examFixture()
  try {
    const closes = new Date(Date.now() + 3600000).toISOString(),
      q = await quiz({ review_policy: 'after_close', closes_at: closes })
    await identity(learner)
    const start = await rpc('start_attempt', [q.id, randomUUID()]),
      payload = await rpc('get_attempt', [start.attempt_id])
    assert.equal(Date.parse(start.review_release_at), Date.parse(closes))
    const result = await rpc('submit_attempt', [
      start.attempt_id,
      1,
      changes(payload, q.questions),
    ])
    assert.equal(result.review_available, false)
    noSecrets(result)
    const privateReview = await rpc('get_attempt_result', [start.attempt_id])
    noSecrets(privateReview)
    assert.ok(!privateReview.items)
    await identity(null, 'postgres')
    await db.query(
      "update private.quiz_attempts set review_release_at=clock_timestamp()-interval '1 second' where id=$1",
      [start.attempt_id],
    )
    await identity(learner)
    assert.equal(
      (await rpc('get_attempt_result', [start.attempt_id])).review_available,
      true,
    )
    const scoreOnly = await quiz({ review_policy: 'score_only' })
    await identity(learner)
    const s = await rpc('start_attempt', [scoreOnly.id, randomUUID()])
    await rpc('submit_attempt', [s.attempt_id, 1, []])
    noSecrets(await rpc('get_attempt_result', [s.attempt_id]))
    const ongoing = await quiz({ visibility: 'unlisted' })
    await identity(author)
    const code = await rpc('rotate_quiz_code', [ongoing.id, null])
    await identity(learner)
    assert.equal((await rpc('redeem_quiz_code', [code])).ok, true)
    const a = await rpc('start_attempt', [ongoing.id, randomUUID()])
    await identity(author)
    await rpc('rotate_quiz_code', [ongoing.id, null])
    await rpc('archive_quiz', [ongoing.id])
    await identity(learner)
    assert.equal(
      (await rpc('get_quiz_detail', [ongoing.id])).resumable_attempt_id,
      a.attempt_id,
    )
    assert.equal((await rpc('get_attempt', [a.attempt_id])).items.length, 4)
    await identity(null, 'postgres')
    await db.query(
      "update public.quizzes set moderation_status='hidden' where id=$1",
      [ongoing.id],
    )
    await identity(learner)
    const hidden = await rpc('get_attempt', [a.attempt_id])
    assert.equal(hidden.status, 'expired')
    assert.ok(!hidden.items)
    const hiddenResult = await rpc('get_attempt_result', [a.attempt_id])
    assert.equal(hiddenResult.review_available, false)
    noSecrets(hiddenResult)
    await identity(null, 'postgres')
    await db.query(
      "update public.profiles set status='suspended' where id=$1",
      [learner],
    )
    await identity(learner)
    await assert.rejects(
      rpc('save_attempt_answers', [a.attempt_id, 1, []]),
      /ACCOUNT_SUSPENDED/,
    )
  } finally {
    await db.close()
  }
})

test('Phase 3: private access, open/close schedules and earliest deadline are server-enforced', async () => {
  const { db, identity, rpc, quiz } = await examFixture()
  try {
    const privateQuiz = await quiz({ visibility: 'private' })
    await identity(learner)
    assert.equal(
      (await rpc('start_attempt', [privateQuiz.id, randomUUID()])).error,
      'NOT_FOUND',
    )
    const future = await quiz({
      opens_at: new Date(Date.now() + 3600000).toISOString(),
      closes_at: new Date(Date.now() + 7200000).toISOString(),
    })
    await identity(learner)
    assert.equal(
      (await rpc('start_attempt', [future.id, randomUUID()])).error,
      'QUIZ_NOT_OPEN',
    )
    assert.equal(
      (await rpc('get_quiz_detail', [future.id])).start_error,
      'QUIZ_NOT_OPEN',
    )
    const closed = await quiz({
      closes_at: new Date(Date.now() - 60000).toISOString(),
    })
    await identity(learner)
    assert.equal(
      (await rpc('start_attempt', [closed.id, randomUUID()])).error,
      'QUIZ_CLOSED',
    )
    await identity(null, 'postgres')
    assert.equal(
      (
        await db.query(
          'select count(*)::integer as count from private.attempt_scopes where user_id=$1',
          [learner],
        )
      ).rows[0].count,
      0,
    )
    const closes = new Date(Date.now() + 120000).toISOString(),
      timed = await quiz({
        mode: 'exam',
        duration_seconds: 600,
        closes_at: closes,
      })
    await identity(learner)
    const started = await rpc('start_attempt', [timed.id, randomUUID()])
    assert.equal(Date.parse(started.deadline_at), Date.parse(closes))
    assert.equal(
      (await rpc('start_attempt', [timed.id, randomUUID(), randomUUID()]))
        .error,
      'NOT_FOUND',
    )
  } finally {
    await db.close()
  }
})
