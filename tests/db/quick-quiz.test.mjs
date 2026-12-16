import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { examFixture, author, learner } from './exam-fixture.mjs'

test('inline creation is atomic, replay-safe, and uses the regular author and learner permissions', async () => {
  const { db, identity, quiz, rpc } = await examFixture()
  try {
    const { config, questions } = await quiz({
      title: 'Inline quiz',
      shuffle_questions: false,
    })
    const items = questions.slice(2).map(({ id: _id, ...data }) => ({
      ...data,
      group_id: null,
      explanation: [],
    }))
    const request = randomUUID()
    const args = [request, config, items, true]
    await identity(null, 'anon')
    await assert.rejects(
      rpc('create_quiz_with_questions', args),
      /permission denied/,
    )
    await identity(author)
    const bad = { ...items[1], answer_key: { accepted: [] } }
    await assert.rejects(
      rpc('create_quiz_with_questions', [
        request,
        config,
        [items[0], bad],
        true,
      ]),
      /VALIDATION_ERROR/,
    )
    await identity(null, 'postgres')
    const counts = async () =>
      (
        await db.query(`select
        (select count(*)::int from private.quick_quiz_requests) as requests,
        (select count(*)::int from private.quick_quiz_banks) as banks,
        (select count(*)::int from private.questions) as questions,
        (select count(*)::int from public.quizzes) as quizzes`)
      ).rows[0]
    assert.deepEqual(await counts(), {
      requests: 0,
      banks: 0,
      questions: 4,
      quizzes: 1,
    })
    await identity(author)
    const id = await rpc('create_quiz_with_questions', args)
    assert.equal(await rpc('create_quiz_with_questions', args), id)
    await assert.rejects(
      rpc('create_quiz_with_questions', [
        request,
        { ...config, title: 'Different' },
        items,
        true,
      ]),
      /REVISION_CONFLICT/,
    )
    const draftId = await rpc('create_quiz_with_questions', [
      randomUUID(),
      config,
      items,
      false,
    ])
    const draft = await rpc('get_my_quiz_editor', [draftId])
    assert.equal(draft.quiz.lifecycle, 'draft')
    assert.equal(draft.items.length, 2)
    await identity(null, 'postgres')
    assert.deepEqual(await counts(), {
      requests: 2,
      banks: 1,
      questions: 8,
      quizzes: 3,
    })
    await db.query(
      "update private.rate_limits set counter=30,window_start=date_trunc('hour',clock_timestamp()) where actor_id=$1 and action='publish'",
      [author],
    )
    await identity(author)
    await assert.rejects(
      rpc('create_quiz_with_questions', [randomUUID(), config, items, true]),
      /RATE_LIMITED/,
    )
    await identity(null, 'postgres')
    assert.deepEqual(await counts(), {
      requests: 2,
      banks: 1,
      questions: 8,
      quizzes: 3,
    })
    await identity(learner)
    await assert.rejects(rpc('get_my_quiz_editor', [id]), /NOT_FOUND/)
    const started = await rpc('start_attempt', [id, randomUUID(), null])
    const attempt = await rpc('get_attempt', [started.attempt_id])
    assert.equal(attempt.items.length, 2)
    assert.doesNotMatch(JSON.stringify(attempt), /answer_key/)
    const result = await rpc('submit_attempt', [
      started.attempt_id,
      attempt.revision,
      [
        {
          attempt_item_id: attempt.items[0].id,
          response: { value: false },
          flagged: false,
        },
        {
          attempt_item_id: attempt.items[1].id,
          response: { text: 'sai' },
          flagged: false,
        },
      ],
    ])
    assert.equal(result.score_10, 2)
    const review = await rpc('get_attempt_result', [started.attempt_id])
    assert.deepEqual(
      review.items.map((item) => item.answer_key),
      items.map((item) => item.answer_key),
    )
  } finally {
    await db.close()
  }
})
