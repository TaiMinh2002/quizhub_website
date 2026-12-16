import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { author, examFixture, learner } from './exam-fixture.mjs'

test('matching and ordering keep their keys private and sample attempts keep their own denominator', async () => {
  const { db, identity, quiz, rpc } = await examFixture()
  try {
    const baseline = await quiz()
    await identity(author)
    const config = {
      ...baseline.config,
      title: 'Đề rút câu',
      random_question_count: 1,
      shuffle_options: false,
    }
    const bank = await rpc('create_question_bank', [
      config.subject_id,
      'Các loại mới',
      '',
    ])
    const content = { blocks: [{ kind: 'text', text: 'Câu thử' }] }
    const ordering = ['A', 'B', 'C'].map((text) => ({ id: randomUUID(), text }))
    const matching = ['D', 'E', 'F', 'G'].map((text, i) => ({
      id: randomUUID(),
      text,
      side: i < 2 ? 'left' : 'right',
    }))
    const key = {
      ordering: { order_ids: ordering.map(({ id }) => id) },
      matching: {
        pairs: {
          [matching[0].id]: matching[3].id,
          [matching[1].id]: matching[2].id,
        },
      },
    }
    const common = {
      content,
      topic_id: null,
      group_id: null,
      explanation: [],
      tags: [],
      difficulty: 'easy',
    }
    const order = await rpc('save_question', [
      bank,
      null,
      {
        ...common,
        type: 'ordering',
        points: 2,
        options: ordering,
        answer_key: key.ordering,
      },
      null,
    ])
    const match = await rpc('save_question', [
      bank,
      null,
      {
        ...common,
        type: 'matching',
        points: 3,
        options: matching,
        answer_key: key.matching,
      },
      null,
    ])
    await assert.rejects(
      rpc('save_question', [
        bank,
        null,
        {
          ...common,
          type: 'matching',
          points: 3,
          options: matching,
          answer_key: {
            pairs: {
              [matching[0].id]: matching[2].id,
              [matching[1].id]: matching[2].id,
            },
          },
        },
        null,
      ]),
      /VALIDATION_ERROR/,
    )
    const id = await rpc('create_quiz_draft', [config])
    const items = [{ question_id: order.id }, { question_id: match.id }]
    const revision = await rpc('save_quiz_draft', [id, config, items, 1])
    await rpc('publish_quiz', [id, revision])
    await identity(learner)
    assert.equal((await rpc('get_quiz_detail', [id])).question_count, 1)
    const start = await rpc('start_attempt', [id, randomUUID()])
    const run = await rpc('get_attempt', [start.attempt_id])
    assert.equal(run.items.length, 1)
    assert.equal(run.groups.length, 0)
    const [item] = run.items
    assert.equal('answer_key' in item, false)
    const change = {
      attempt_item_id: item.id,
      response: key[item.type],
      flagged: false,
    }
    const saved = await rpc('save_attempt_answers', [
      start.attempt_id,
      run.revision,
      [change],
    ])
    assert.equal(saved.ok, true)
    const submitted = await rpc('submit_attempt', [
      start.attempt_id,
      saved.revision,
      [],
    ])
    assert.equal(submitted.max_score, item.points)
    assert.equal(submitted.score_10, 10)
    assert.equal(submitted.correct_count, 1)
    await identity(author)
    const all = { ...config, random_question_count: null, max_attempts: 2 }
    const editor = await rpc('get_my_quiz_editor', [id])
    await rpc('publish_quiz', [
      id,
      await rpc('save_quiz_draft', [id, all, items, editor.revision]),
    ])
    await identity(learner)
    const next = await rpc('start_attempt', [id, randomUUID()])
    const attempt = await rpc('get_attempt', [next.attempt_id])
    assert.equal(attempt.items.length, 2)
    const changes = attempt.items.map((i) => ({
      attempt_item_id: i.id,
      response: key[i.type],
      flagged: false,
    }))
    const ended = await rpc('submit_attempt', [
      next.attempt_id,
      attempt.revision,
      changes,
    ])
    assert.equal(ended.score_10, 10)
    assert.equal(ended.max_score, 5)
    const review = await rpc('get_attempt_result', [next.attempt_id])
    assert.equal(
      review.items
        .find((i) => i.type === 'matching')
        .options.filter((o) => o.side === 'right').length,
      2,
    )
  } finally {
    await db.close()
  }
})
