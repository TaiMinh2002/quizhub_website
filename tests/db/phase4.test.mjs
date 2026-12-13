import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { examFixture, author, learner, other } from './exam-fixture.mjs'
const imported = (difficulty = 'easy') => ({
  type: 'true_false',
  content: { blocks: [{ kind: 'text', text: `Imported ${difficulty}` }] },
  options: [],
  answer_key: { value: true },
  explanation: [],
  difficulty,
  points: 1,
  topic_id: null,
  group_id: null,
  tags: [],
})
async function complete(f, q, user = learner) {
  await f.identity(user)
  const a = await f.rpc('start_attempt', [q.id, randomUUID()]),
    payload = await f.rpc('get_attempt', [a.attempt_id])
  const changes = payload.items.map((item) => ({
    attempt_item_id: item.id,
    response:
      item.type === 'true_false'
        ? { value: false }
        : item.type === 'fill_blank'
          ? { text: 'Hà Nội' }
          : item.type === 'single_choice'
            ? {
                option_ids: [
                  q.questions.find((source) => source.type === item.type)
                    .options[0].id,
                ],
              }
            : {
                option_ids: [
                  q.questions.find((source) => source.type === item.type)
                    .options[0].id,
                ],
              },
    flagged: false,
  }))
  await f.rpc('submit_attempt', [a.attempt_id, payload.revision, changes])
  return a.attempt_id
}
test('Phase 4 import receipts and atomic validation; generator returns exact independent counts', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz(),
      bank = (await f.rpc('list_my_question_banks'))[0].id,
      batch = randomUUID(),
      rows = ['easy', 'medium', 'hard'].map(imported)
    const before = (await f.rpc('list_my_questions', [bank, 0, 100])).length
    assert.equal(
      (await f.rpc('import_questions', [bank, rows, batch])).inserted_count,
      3,
    )
    assert.equal(
      (await f.rpc('import_questions', [bank, rows, batch])).replayed,
      true,
    )
    assert.equal(
      (await f.rpc('list_my_questions', [bank, 0, 100])).length,
      before + 3,
    )
    await assert.rejects(
      f.rpc('import_questions', [bank, [...rows, imported()], batch]),
      /IMPORT_BATCH_CONFLICT/,
    )
    await assert.rejects(
      f.rpc('import_questions', [
        bank,
        [imported(), { ...imported(), points: 0 }],
        randomUUID(),
      ]),
      /VALIDATION_ERROR/,
    )
    assert.equal(
      (await f.rpc('list_my_questions', [bank, 0, 100])).length,
      before + 3,
    )
    const missing = await f.rpc('generate_draft_items', [
      q.id,
      bank,
      1,
      1,
      2,
      q.revision,
      [],
    ])
    assert.equal(missing.error, 'INSUFFICIENT_QUESTIONS')
    assert.equal(missing.missing.hard, 1)
    assert.equal(
      (await f.rpc('get_my_quiz_editor', [q.id])).revision,
      q.revision,
    )
    const generated = await f.rpc('generate_draft_items', [
      q.id,
      bank,
      1,
      1,
      1,
      q.revision,
      [],
    ])
    assert.equal(generated.selected_count, 3)
    const editor = await f.rpc('get_my_quiz_editor', [q.id])
    assert.equal(new Set(editor.items.map((item) => item.id)).size, 3)
    assert.ok(editor.items.every((item) => !item.group_id))
    assert.deepEqual(editor.items.map((item) => item.difficulty).sort(), [
      'easy',
      'hard',
      'medium',
    ])
    await assert.rejects(
      f.rpc('generate_draft_items', [q.id, bank, 1, 1, 1, q.revision, []]),
      /REVISION_CONFLICT/,
    )
    await f.identity(other)
    await assert.rejects(
      f.rpc('import_questions', [bank, rows, randomUUID()]),
      /NOT_FOUND/,
    )
    await assert.rejects(
      f.rpc('generate_draft_items', [
        q.id,
        bank,
        1,
        0,
        0,
        generated.revision,
        [],
      ]),
      /NOT_FOUND/,
    )
  } finally {
    await f.db.close()
  }
})
test('Phase 4 dashboard/wrong drill respect review release, history filters and creator aggregate privacy', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz()
    await complete(f, q)
    const dashboard = await f.rpc('get_my_dashboard', [30])
    assert.equal(dashboard.completed_count, 1)
    assert.equal(Number(dashboard.average_score), 7)
    assert.ok(dashboard.topics.length)
    assert.equal(dashboard.topics[0].accuracy, null)
    const wrong = await f.rpc('list_wrong_questions')
    assert.equal(wrong.length, 1)
    assert.equal(wrong[0].type, 'multiple_choice')
    assert.ok(wrong[0].answer_key)
    assert.ok(
      await f.rpc('create_report', [
        q.id,
        'wrong_answer',
        'Released wrong item',
        wrong[0].id,
        null,
      ]),
    )
    assert.equal((await f.rpc('list_wrong_questions', [1, 1])).length, 0)
    const history = await f.rpc('list_my_attempt_history', [
      0,
      24,
      'submitted',
      q.config.subject_id,
      null,
      null,
    ])
    assert.equal(history.items.length, 1)
    assert.equal(
      (await f.rpc('list_my_attempt_history', [0, 24, 'in_progress'])).items
        .length,
      0,
    )
    await f.identity(other)
    assert.equal((await f.rpc('list_wrong_questions')).length, 0)
    assert.equal((await f.rpc('get_my_dashboard')).attempt_count, 0)
    await assert.rejects(
      f.rpc('create_report', [
        q.id,
        'wrong_answer',
        'Not my review',
        wrong[0].id,
        null,
      ]),
      /NOT_FOUND/,
    )
    await assert.rejects(f.rpc('get_creator_analytics', [q.id]), /NOT_FOUND/)
    await f.identity(author)
    const creator = await f.rpc('get_creator_analytics', [q.id])
    assert.equal(creator.completed_count, 1)
    assert.equal(Number(creator.average_score), 7)
    for (const key of [
      'user_id',
      'display_name',
      'email',
      'answer_key',
      'response',
    ])
      assert.ok(!JSON.stringify(creator).includes(`"${key}"`))
    const hidden = await f.quiz({ review_policy: 'score_only' })
    await complete(f, hidden)
    const before = await f.rpc('get_my_dashboard')
    assert.equal(before.topics[0].sample_count, 4)
    assert.equal((await f.rpc('list_wrong_questions')).length, 1)
    const delayed = await f.quiz({
      review_policy: 'after_close',
      closes_at: new Date(Date.now() + 3600000).toISOString(),
    })
    const attempt = await complete(f, delayed)
    assert.equal((await f.rpc('get_my_dashboard')).topics[0].sample_count, 4)
    assert.equal((await f.rpc('list_wrong_questions')).length, 1)
    await f.identity(null, 'postgres')
    await f.db.query(
      "update private.quiz_attempts set review_release_at=clock_timestamp()-interval '1 second' where id=$1",
      [attempt],
    )
    await f.identity(learner)
    assert.equal((await f.rpc('list_wrong_questions')).length, 2)
    assert.equal((await f.rpc('get_my_dashboard')).topics[0].sample_count, 8)
    assert.equal(
      Number((await f.rpc('get_my_dashboard')).topics[0].accuracy),
      75,
    )
    await f.identity(null, 'postgres')
    await f.db.query(
      "update public.quizzes set moderation_status='hidden' where id=$1",
      [delayed.id],
    )
    await f.identity(learner)
    assert.equal((await f.rpc('list_wrong_questions')).length, 1)
  } finally {
    await f.db.close()
  }
})
test('Phase 4 favorites, qualified reviews, opt-in/version-scoped ranks and reports are isolated', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({ leaderboard_enabled: true, max_attempts: 3 })
    await f.identity(learner)
    assert.equal(await f.rpc('toggle_favorite', [q.id, true]), true)
    assert.equal((await f.rpc('list_my_favorites')).length, 1)
    assert.equal((await f.rpc('get_my_quiz_engagement', [q.id])).favorite, true)
    await assert.rejects(
      f.rpc('upsert_review', [q.id, 5, 'Not completed']),
      /REVIEW_NOT_ELIGIBLE/,
    )
    await complete(f, q)
    await f.rpc('update_my_profile', ['Learner A', true])
    const review = await f.rpc('upsert_review', [
      q.id,
      4,
      '<script>is text</script>',
    ])
    const report = await f.rpc('create_report', [
      q.id,
      'wrong_answer',
      'Check this',
    ])
    assert.equal(
      await f.rpc('create_report', [q.id, 'wrong_answer', 'Retry']),
      report,
    )
    assert.equal((await f.rpc('list_my_reports')).length, 1)
    await complete(f, q) // Two attempts still yield one leaderboard entry and one drill item.
    assert.equal((await f.rpc('list_wrong_questions')).length, 1)
    await f.identity(other)
    assert.equal((await f.rpc('list_my_reports')).length, 0)
    assert.equal((await f.rpc('list_my_favorites')).length, 0)
    await assert.rejects(
      f.rpc('upsert_review', [q.id, 5, 'No attempt']),
      /REVIEW_NOT_ELIGIBLE/,
    )
    await complete(f, q, other)
    await f.rpc('update_my_profile', ['Learner B', true])
    // Fix only fixture timing so the deterministic ranking tie-break can be asserted.
    await f.identity(null, 'postgres')
    await f.db.query(
      'update private.quiz_attempts set duration_seconds=case when user_id=$1 then 8 else 9 end where quiz_id=$2',
      [learner, q.id],
    )
    await f.identity(null, 'anon')
    const board = await f.rpc('get_leaderboard', [q.id])
    assert.equal(board.items.length, 2)
    assert.equal(board.items[0].display_name, 'Learner A')
    await f.identity(null, 'postgres')
    await f.db.query(
      "update private.quiz_attempts set duration_seconds=8,submitted_at=case when user_id=$1 then '2026-12-01'::timestamptz else '2026-11-30'::timestamptz end where quiz_id=$2",
      [learner, q.id],
    )
    await f.identity(null, 'anon')
    assert.equal(
      (await f.rpc('get_leaderboard', [q.id])).items[0].display_name,
      'Learner B',
    )
    await f.identity(null, 'postgres')
    await f.db.query(
      "update private.quiz_attempts set submitted_at='2026-12-01'::timestamptz where quiz_id=$1",
      [q.id],
    )
    const expected =
      (
        await f.db.query(
          'select user_id from private.quiz_attempts where quiz_id=$1 order by id limit 1',
          [q.id],
        )
      ).rows[0].user_id === learner
        ? 'Learner A'
        : 'Learner B'
    await f.identity(null, 'anon')
    assert.equal(
      (await f.rpc('get_leaderboard', [q.id])).items[0].display_name,
      expected,
    )

    for (const field of ['user_id', 'id', 'email', 'attempt_id'])
      assert.ok(!JSON.stringify(board).includes(`"${field}"`))
    assert.equal((await f.rpc('list_quiz_reviews', [q.id])).items[0].id, review)
    await f.identity(learner)
    await f.rpc('update_my_profile', ['Learner A', false])
    assert.equal((await f.rpc('get_leaderboard', [q.id])).items.length, 1)
    await f.rpc('create_report', [
      q.id,
      'inappropriate',
      'Review text',
      null,
      review,
    ])
    await f.rpc('delete_my_review', [q.id])
    assert.equal((await f.rpc('list_quiz_reviews', [q.id])).items.length, 0)
    await f.rpc('upsert_review', [q.id, 5, 'Reposted'])
    assert.equal((await f.rpc('list_quiz_reviews', [q.id])).items.length, 1)
    await f.identity(null, 'postgres')
    await f.db.query("update private.reviews set status='hidden' where id=$1", [
      review,
    ])
    await f.identity(learner)
    await f.rpc('delete_my_review', [q.id])
    await f.rpc('upsert_review', [q.id, 5, 'Cannot bypass moderation'])
    assert.equal((await f.rpc('list_quiz_reviews', [q.id])).items.length, 0)
    assert.equal(
      (await f.rpc('get_my_quiz_engagement', [q.id])).my_review.status,
      'hidden',
    )
    await f.identity(author)
    await assert.rejects(
      f.rpc('upsert_review', [q.id, 5, 'My own quiz']),
      /REVIEW_NOT_ELIGIBLE/,
    )
    const editor = await f.rpc('get_my_quiz_editor', [q.id])
    await f.rpc('save_quiz_draft', [
      q.id,
      { ...editor.config, title: 'Version two' },
      editor.items.map((item) => ({ question_id: item.id })),
      editor.revision,
    ])
    const current = await f.rpc('get_my_quiz_editor', [q.id])
    await f.rpc('publish_quiz', [q.id, current.revision])
    await f.identity(learner)
    assert.equal((await f.rpc('get_leaderboard', [q.id])).items.length, 0)
    await f.identity(author)
    const exam = await f.quiz({
      mode: 'exam',
      duration_seconds: 60,
      closes_at: new Date(Date.now() + 3600000).toISOString(),
      leaderboard_enabled: true,
    })
    await complete(f, exam)
    assert.equal(
      (await f.rpc('get_leaderboard', [exam.id])).reason,
      'LEADERBOARD_NOT_RELEASED',
    )
    await f.identity(null, 'postgres')
    await f.db.query(
      "update public.quizzes set moderation_status='hidden' where id=$1",
      [q.id],
    )
    await f.identity(learner)
    assert.equal((await f.rpc('list_my_favorites')).length, 0)
    await assert.rejects(f.rpc('get_leaderboard', [q.id]), /NOT_FOUND/)
    await assert.rejects(
      f.db.query('select * from private.reviews'),
      /permission denied/,
    )
  } finally {
    await f.db.close()
  }
})
