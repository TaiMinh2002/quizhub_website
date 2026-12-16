import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { examFixture, author, learner } from './exam-fixture.mjs'

test('only operator-registered quizzes are scoped to one path and outside personal quota', async () => {
  const { db, quiz, identity, rpc } = await examFixture()
  try {
    await db.exec(
      await readFile(
        new URL('../../supabase/study_paths.sql', import.meta.url),
        'utf8',
      ),
    )
    const [one, two] = (
      await db.query(`
      select a.topic_id,a.path_id,a.section from private.study_path_topics a
      where a.topic_id=(
        select m.topic_id from private.study_path_topics m
        join private.study_paths p on p.id=m.path_id
        join public.subjects s on s.id=p.subject_id
        where s.slug='toan-hoc' group by m.topic_id having count(*)>1 order by m.topic_id limit 1
      ) order by a.path_id`)
    ).rows
    const sample = await quiz({}, one.topic_id)
    const personal = await quiz(
      { title: 'QuizHub 2B · Toán học' },
      one.topic_id,
    )
    const subject = sample.config.subject_id
    const hits = async (row) =>
      (await rpc('list_study_quizzes', [row.path_id, subject, row.section]))
        .map((q) => q.id)
        .sort()
    const both = [sample.id, personal.id].sort()
    await identity(null, 'anon')
    assert.deepEqual(await hits(two), both)
    for (const role of [null, author, learner]) {
      await identity(role, role ? 'authenticated' : 'anon')
      for (const name of [
        'sample_questions',
        'sample_banks',
        'sample_quizzes',
      ]) {
        await assert.rejects(
          db.query('select * from private.' + name),
          /permission denied/,
        )
      }
      await assert.rejects(
        db.query(
          "insert into private.sample_quizzes(quiz_id,batch,path_id,section) values($1,'test',$2,$3)",
          [personal.id, two.path_id, two.section],
        ),
        /permission denied/,
      )
    }
    await identity(null, 'postgres')
    await db.query(
      "insert into private.sample_quizzes(quiz_id,batch,path_id,section) values($1,'test',$2,$3)",
      [sample.id, one.path_id, one.section],
    )
    await db.query(
      'insert into public.quizzes(owner_id) select $1 from generate_series(1,98)',
      [author],
    )
    await identity(learner)
    assert.deepEqual(await hits(one), both)
    assert.deepEqual(await hits(two), [personal.id])
    await identity(author)
    await rpc('create_quiz_draft', [sample.config])
    await assert.rejects(
      rpc('create_quiz_draft', [personal.config]),
      /QUOTA_EXCEEDED/,
    )
    const rev = await rpc('save_quiz_draft', [
      sample.id,
      { ...sample.config, title: 'Revised' },
      sample.questions.map((q) => ({ question_id: q.id })),
      sample.revision,
    ])
    await identity(null, 'postgres')
    await db.query(
      "update private.rate_limits set counter=30,window_start=date_trunc('hour',clock_timestamp()) where actor_id=$1 and action='publish'",
      [author],
    )
    await identity(author)
    await assert.rejects(rpc('publish_quiz', [sample.id, rev]), /RATE_LIMITED/)
  } finally {
    await db.close()
  }
})
