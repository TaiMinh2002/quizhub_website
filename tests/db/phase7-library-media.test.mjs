import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { examFixture, learner, author, other } from './exam-fixture.mjs'

test('collections and badges stay private and a followed creator feed only includes visible published quizzes', async () => {
  const { db, identity, rpc, quiz } = await examFixture()
  try {
    const published = await quiz()
    const hidden = await quiz({ visibility: 'unlisted' })
    await identity(learner)
    const group = await rpc('save_quiz_collection', [null, 'Ôn cuối kỳ'])
    await rpc('set_collection_quiz', [group, published.id, true])
    await rpc('set_collection_quiz', [group, published.id, true])
    await assert.rejects(
      rpc('set_collection_quiz', [group, hidden.id, true]),
      /NOT_FOUND/,
    )
    assert.equal((await rpc('list_collection_quizzes', [group])).length, 1)
    assert.equal(
      (await rpc('get_quiz_creator_follow', [published.id])).following,
      false,
    )
    await rpc('set_quiz_creator_follow', [published.id, true])
    assert.deepEqual(
      (await rpc('list_followed_quizzes')).map((q) => q.id),
      [published.id],
    )
    assert.equal((await rpc('get_my_learning_badges')).first_attempt, false)
    const started = await rpc('start_attempt', [published.id, randomUUID()])
    await rpc('submit_attempt', [started.attempt_id, started.revision, []])
    assert.equal((await rpc('get_my_learning_badges')).first_attempt, true)
    await identity(other)
    assert.deepEqual(await rpc('list_quiz_collections'), [])
    assert.deepEqual(await rpc('list_followed_quizzes'), [])
    await assert.rejects(rpc('delete_quiz_collection', [group]), /NOT_FOUND/)
    await identity(null, 'postgres')
    await db.query(
      "update public.quizzes set moderation_status='hidden' where id=$1",
      [published.id],
    )
    await identity(learner)
    assert.deepEqual(await rpc('list_collection_quizzes', [group]), [])
    assert.deepEqual(await rpc('list_followed_quizzes'), [])
  } finally {
    await db.close()
  }
})

test('author media needs a bounded reservation, is scoped to a selected attempt, and keeps immutable references', async () => {
  const { db, identity, rpc, quiz } = await examFixture({ storage: true })
  try {
    const baseline = await quiz({ review_policy: 'score_only' })
    await identity(null, 'postgres')
    const bucket = (
      await db.query(
        "select public from storage.buckets where id='quiz-author-media'",
      )
    ).rows[0]
    assert.equal(bucket.public, false)
    await identity(author)
    await assert.rejects(
      rpc('reserve_question_media', [
        'image',
        'image/png',
        500001,
        randomUUID(),
      ]),
      /VALIDATION_ERROR/,
    )
    const asset = await rpc('reserve_question_media', [
      'image',
      'image/png',
      30,
      randomUUID(),
    ])
    const insert =
      "insert into storage.objects(bucket_id,name,metadata) values('quiz-author-media',$1,$2)"
    const metadata = { size: 30, mimetype: 'image/png' }
    await assert.rejects(
      db.query(insert, [asset, { ...metadata, size: 31 }]),
      /row-level security/,
    )
    await identity(other)
    await assert.rejects(
      db.query(insert, [asset, metadata]),
      /row-level security/,
    )
    await identity(author)
    await db.query(insert, [asset, metadata])
    await rpc('complete_question_media', [asset])
    await db.query(
      "select set_config('storage.operation','object.get_authenticated',false)",
    )
    assert.equal(
      (
        await db.query('select name from storage.objects where name=$1', [
          asset,
        ])
      ).rows.length,
      1,
    )
    await db.query("select set_config('storage.operation','object.sign',false)")
    assert.equal(
      (
        await db.query('select name from storage.objects where name=$1', [
          asset,
        ])
      ).rows.length,
      0,
    )
    const bank = await rpc('create_question_bank', [
      baseline.config.subject_id,
      'Đề có ảnh',
      '',
    ])
    const data = {
      ...baseline.questions[0],
      group_id: null,
      content: {
        blocks: [{ kind: 'image', text: 'Sơ đồ minh họa', asset_id: asset }],
      },
    }
    delete data.id
    const question = await rpc('save_question', [bank, null, data, null])
    const config = { ...baseline.config, title: 'Ảnh trong đề' }
    const id = await rpc('create_quiz_draft', [config])
    await rpc('publish_quiz', [
      id,
      await rpc('save_quiz_draft', [
        id,
        config,
        [{ question_id: question.id }],
        1,
      ]),
    ])
    await assert.rejects(
      rpc('delete_question_media', [asset, false]),
      /MEDIA_IN_USE/,
    )
    await identity(learner)
    await db.query(
      "select set_config('storage.operation','object.get_authenticated',false)",
    )
    assert.equal(
      (
        await db.query('select name from storage.objects where name=$1', [
          asset,
        ])
      ).rows.length,
      0,
    )
    const attempt = await rpc('start_attempt', [id, randomUUID()])
    const payload = await rpc('get_attempt', [attempt.attempt_id])
    assert.equal(payload.items[0].content.blocks[0].asset_id, asset)
    assert.equal(
      (
        await db.query('select name from storage.objects where name=$1', [
          asset,
        ])
      ).rows.length,
      1,
    )
    await rpc('submit_attempt', [attempt.attempt_id, payload.revision, []])
    assert.equal(
      (
        await db.query('select name from storage.objects where name=$1', [
          asset,
        ])
      ).rows.length,
      0,
    )
    await identity(other)
    const otherBank = await rpc('create_question_bank', [
      config.subject_id,
      'Ngân hàng riêng',
      '',
    ])
    await assert.rejects(
      rpc('save_question', [otherBank, null, data, null]),
      /MEDIA_UPLOAD_REQUIRED/,
    )
    await identity(author)
    const disposable = await rpc('reserve_question_media', [
      'image',
      'image/png',
      30,
      randomUUID(),
    ])
    await db.query(insert, [disposable, metadata])
    await rpc('delete_question_media', [disposable, false])
    await db.query(
      "delete from storage.objects where bucket_id='quiz-author-media' and name=$1",
      [disposable],
    )
    await rpc('delete_question_media', [disposable, true])
    assert.equal((await rpc('list_question_media')).length, 1)
  } finally {
    await db.close()
  }
})
