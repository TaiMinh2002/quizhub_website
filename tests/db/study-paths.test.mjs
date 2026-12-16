import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { examFixture, learner } from './exam-fixture.mjs'

test('study paths preserve existing topics and only match visible public items', async () => {
  const { db, rpc, identity, quiz } = await examFixture()
  try {
    const seed = await readFile(
      new URL('../../supabase/study_paths.sql', import.meta.url),
      'utf8',
    )
    const originals = (await db.query('select id from public.topics')).rows
    await db.exec(seed)
    await db.exec(seed)
    const snapshot = (
      await db.query(`select
      (select count(*) from public.topics) topics,
      (select count(*) from private.study_path_topics) links,
      (select count(*) from private.study_paths) paths,
      (select count(*) from private.questions) questions,
      (select count(*) from public.quizzes) quizzes`)
    ).rows[0]
    assert.deepEqual(snapshot, {
      topics: 1066,
      links: 1222,
      paths: 125,
      questions: 0,
      quizzes: 0,
    })
    await identity(null, 'anon')
    const ids = new Set(
      (await db.query('select id from public.topics')).rows.map((t) => t.id),
    )
    assert.ok(originals.every((t) => ids.has(t.id)))
    await assert.rejects(
      db.query('select * from private.study_paths'),
      /permission denied/,
    )
    const subjects = (await db.query('select id,slug from public.subjects'))
      .rows
    const math = subjects.find((s) => s.slug === 'toan-hoc').id
    const jp = subjects.find((s) => s.slug === 'tieng-nhat').id
    let total = 0
    for (const s of subjects) {
      const paths = await rpc('get_study_paths', [s.id])
      assert.ok(paths.length >= 5)
      for (const p of paths) {
        assert.ok(p.practice_forms.length && p.topics.length >= 5)
        assert.ok(new Set(p.topics.map((t) => t.section)).size >= 2)
      }
      total += paths.length
    }
    assert.equal(total, 125)
    const paths = await rpc('get_study_paths', [math])
    const grade = paths.find((p) => p.slug === 'lop-9')
    const topic = grade.topics.find(
      (t) => t.name === 'Định lý Viète và ứng dụng',
    )
    const exam = paths.find((p) => p.slug === 'vao-10')
    assert.ok(exam.topics.some((t) => t.id === topic.id))
    const japanese = await rpc('get_study_paths', [jp])
    assert.deepEqual(
      japanese.filter((p) => p.track === 'JLPT').map((p) => p.name),
      ['N5', 'N4', 'N3', 'N2', 'N1'],
    )
    assert.equal(
      japanese
        .find((p) => p.slug === 'n5')
        .topics.filter((t) => t.section === 'Từ vựng').length,
      10,
    )
    const publicQuiz = await quiz(
      { title: 'Đề thi Toán 9', description: 'Chuyên đề đường tròn' },
      topic.id,
    )
    await quiz(
      { title: 'Đề thi Toán nội bộ', visibility: 'unlisted' },
      topic.id,
    )
    const args = [grade.id, math, topic.section, topic.id]
    for (const [user, role] of [
      [null, 'anon'],
      [learner, 'authenticated'],
    ]) {
      await identity(user, role)
      const matches = await rpc('list_study_quizzes', args)
      assert.equal(matches.length, 1)
      assert.equal(matches[0].id, publicQuiz.id)
      assert.deepEqual(matches, await rpc('list_public_quizzes', []))
      for (const search of [
        'DE THI TOAN',
        'Đề thi Toán'.normalize('NFD'),
        ' duong   tron ',
      ]) {
        assert.deepEqual(await rpc('list_public_quizzes', [search]), matches)
        assert.deepEqual(
          await rpc('list_study_quizzes', [...args, null, search]),
          matches,
        )
      }
      assert.deepEqual(await rpc('list_public_quizzes', ['noi bo']), [])
      assert.deepEqual(
        await rpc('list_study_quizzes', [...args, null, 'noi bo']),
        [],
      )
      assert.deepEqual(
        await rpc('list_public_quizzes', [
          'de thi',
          null,
          math,
          topic.id,
          'hard',
        ]),
        [],
      )
      assert.equal((await rpc('list_study_quizzes', [exam.id, math])).length, 1)
      for (const other of [
        [grade.id, jp],
        [grade.id, math, 'Hình học'],
        [paths[0].id, math, null, topic.id],
      ]) {
        assert.deepEqual(await rpc('list_study_quizzes', other), [])
      }
    }
    await identity(null, 'postgres')
    await db.query('update public.topics set is_active=false where id=$1', [
      topic.id,
    ])
    await db.query('update public.subjects set is_active=false where id=$1', [
      jp,
    ])
    await identity(null, 'anon')
    assert.deepEqual(await rpc('list_study_quizzes', args), [])
    assert.deepEqual(await rpc('get_study_paths', [jp]), [])
    assert.ok(
      !(await rpc('get_study_paths', [math])).some((p) =>
        p.topics.some((t) => t.id === topic.id),
      ),
    )
  } finally {
    await db.close()
  }
})
