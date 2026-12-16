import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
const uidA = '00000000-0000-4000-8000-000000000010',
  uidB = '00000000-0000-4000-8000-000000000011'
function config(subject, extra = {}) {
  return {
    title: 'Đề luyện tập',
    description: 'Tự biên soạn',
    subject_id: subject,
    difficulty: 'easy',
    mode: 'practice',
    visibility: 'public',
    duration_seconds: null,
    max_attempts: 1,
    opens_at: null,
    closes_at: null,
    review_policy: 'immediate',
    shuffle_questions: true,
    shuffle_options: true,
    passing_score: 5,
    leaderboard_enabled: false,
    allow_report: true,
    ...extra,
  }
}
function question(type = 'single_choice', extra = {}) {
  const options = type.includes('choice')
    ? [0, 1, 2].map((index) => ({
        id: randomUUID(),
        text: `Phương án ${index}`,
      }))
    : []
  const answer_key =
    type === 'single_choice'
      ? { option_ids: [options[0].id] }
      : type === 'multiple_choice'
        ? { option_ids: [options[0].id, options[1].id] }
        : type === 'true_false'
          ? { value: true }
          : { accepted: ['Hà Nội'], case_sensitive: false }
  return {
    type,
    content: {
      blocks: [{ kind: 'text', text: 'Nội dung câu hỏi tự biên soạn' }],
    },
    options,
    answer_key,
    explanation: [{ kind: 'text', text: 'Giải thích bí mật' }],
    difficulty: 'easy',
    points: 2,
    topic_id: null,
    group_id: null,
    tags: ['test'],
    ...extra,
  }
}
test('Phase 2 owner authoring, validation, snapshots, catalog, codes and committed throttling', async () => {
  const db = new PGlite()
  try {
    await db.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
    )
    for (const file of (
      await readdir(new URL('../../supabase/migrations', import.meta.url))
    )
      .filter((file) => file.endsWith('.sql'))
      .sort())
      await db.exec(
        await readFile(
          new URL(`../../supabase/migrations/${file}`, import.meta.url),
          'utf8',
        ),
      )
    await db.exec(
      await readFile(
        new URL('../../supabase/seed.sql', import.meta.url),
        'utf8',
      ),
    )
    for (const id of [uidA, uidB])
      await db.query('insert into auth.users(id) values($1)', [id])
    const subjects = (
      await db.query(
        "select id,slug from public.subjects where slug in ('tieng-anh','toan-hoc','triet-hoc')",
      )
    ).rows
    async function identity(role, id = '') {
      await db.exec('reset role')
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id,
      ])
      await db.exec(`set role ${role}`)
    }
    async function call(name, params = []) {
      const placeholders = params.map((_, i) => `$${i + 1}`).join(',')
      return (
        await db.query(`select public.${name}(${placeholders}) as data`, params)
      ).rows[0].data
    }
    async function denied(
      name,
      params = [],
      pattern = /NOT_FOUND|permission denied|AUTH_REQUIRED/,
    ) {
      await assert.rejects(call(name, params), pattern)
    }
    await identity('authenticated', uidA)
    const created = []
    for (const subject of subjects) {
      const bank = await call('create_question_bank', [
        subject.id,
        `Ngân hàng ${subject.slug}`,
        '',
      ])
      const q = question()
      const saved = await call('save_question', [bank, null, q, null])
      const cfg = config(subject.id)
      const quiz = await call('create_quiz_draft', [cfg])
      const revision = await call('save_quiz_draft', [
        quiz,
        cfg,
        [{ question_id: saved.id, points_override: null }],
        1,
      ])
      const published = await call('publish_quiz', [quiz, revision])
      created.push({
        subject: subject.id,
        bank,
        q,
        saved,
        cfg,
        quiz,
        revision: published.revision,
        version: published.version_id,
      })
    }
    const first = created[0]
    const group = await call('save_question_group', [
      first.bank,
      null,
      'Đoạn đọc',
      [{ kind: 'text', text: 'Passage bí mật' }],
      null,
    ])
    const wrongTopic = (
      await db.query(
        'select id from public.topics where subject_id<>$1 limit 1',
        [first.subject],
      )
    ).rows[0].id
    await denied(
      'save_question',
      [
        first.bank,
        null,
        question('single_choice', { topic_id: wrongTopic }),
        null,
      ],
      /INVALID_TOPIC/,
    )
    const wrongGroup = await call('save_question_group', [
      created[1].bank,
      null,
      'Nhóm môn khác',
      [{ kind: 'text', text: 'Một đoạn đọc khác' }],
      null,
    ])
    await denied(
      'save_question',
      [
        first.bank,
        null,
        question('single_choice', { group_id: wrongGroup.id }),
        null,
      ],
      /INVALID_GROUP/,
    )
    const singles = await call('list_my_questions', [first.bank])
    assert.equal(singles.length, 1)
    for (const type of ['multiple_choice', 'true_false', 'fill_blank'])
      await call('save_question', [
        first.bank,
        null,
        question(type, { group_id: group.id }),
        null,
      ])
    const grouped = (await call('list_my_questions', [first.bank])).filter(
      (item) => item.group_id,
    )
    const mixedQuiz = await call('create_quiz_draft', [
      config(first.subject, { visibility: 'private' }),
    ])
    await denied(
      'save_quiz_draft',
      [
        mixedQuiz,
        config(first.subject, { visibility: 'private' }),
        [
          { question_id: grouped[0].id },
          { question_id: first.saved.id },
          { question_id: grouped[1].id },
        ],
        1,
      ],
      /GROUP_NOT_CONTIGUOUS/,
    )
    const mixedRevision = await call('save_quiz_draft', [
      mixedQuiz,
      config(first.subject, { visibility: 'private' }),
      [
        { question_id: first.saved.id },
        ...grouped.map((item) => ({ question_id: item.id })),
      ],
      1,
    ])
    const mixedPublished = await call('publish_quiz', [
      mixedQuiz,
      mixedRevision,
    ])
    await call('save_question_group', [
      first.bank,
      group.id,
      'Đoạn đọc sửa',
      [{ kind: 'code', language: 'java', text: 'class Example {}' }],
      group.revision,
    ])
    await identity('postgres')
    assert.equal(
      (
        await db.query(
          'select count(distinct type)::integer as count from private.quiz_version_items where version_id=$1',
          [mixedPublished.version_id],
        )
      ).rows[0].count,
      4,
    )
    assert.equal(
      (
        await db.query(
          'select passage_snapshot from private.quiz_version_groups where version_id=$1',
          [mixedPublished.version_id],
        )
      ).rows[0].passage_snapshot[0].text,
      'Passage bí mật',
    )
    await assert.rejects(
      db.query(
        "update private.quiz_version_keys set key_snapshot='{}' where version_item_id in(select id from private.quiz_version_items where version_id=$1)",
        [mixedPublished.version_id],
      ),
      /IMMUTABLE_VERSION/,
    )
    await identity('authenticated', uidB)
    await denied('get_quiz_detail', [mixedQuiz])
    const ownBank = await call('create_question_bank', [
      first.subject,
      'Ngân hàng B',
      '',
    ])
    const ownQuestion = await call('save_question', [
      ownBank,
      null,
      question(),
      null,
    ])
    await identity('authenticated', uidA)
    await denied('save_quiz_draft', [
      first.quiz,
      first.cfg,
      [{ question_id: ownQuestion.id }],
      first.revision,
    ])
    await denied(
      'save_question',
      [
        first.bank,
        null,
        question('multiple_choice', { answer_key: { option_ids: [] } }),
        null,
      ],
      /VALIDATION_ERROR/,
    )
    await denied(
      'save_question',
      [
        first.bank,
        null,
        question('true_false', { answer_key: { value: 'true' } }),
        null,
      ],
      /VALIDATION_ERROR/,
    )
    await denied(
      'save_question',
      [
        first.bank,
        null,
        question('fill_blank', {
          answer_key: {
            accepted: ['Hà Nội', '  HÀ  NỘI '],
            case_sensitive: false,
          },
        }),
        null,
      ],
      /VALIDATION_ERROR/,
    )
    await denied(
      'save_question',
      [
        first.bank,
        null,
        question('fill_blank', {
          content: { blocks: [{ kind: null, text: 'invalid' }] },
        }),
        null,
      ],
      /VALIDATION_ERROR/,
    )
    const duplicate = question()
    duplicate.options[1].text = duplicate.options[0].text + ' '
    await denied(
      'save_question',
      [first.bank, null, duplicate, null],
      /VALIDATION_ERROR/,
    )
    await denied(
      'save_question',
      [first.bank, first.saved.id, first.q, 0],
      /REVISION_CONFLICT/,
    )
    await denied(
      'create_quiz_draft',
      [config(first.subject, { mode: 'exam' })],
      /VALIDATION_ERROR/,
    )
    await denied(
      'create_quiz_draft',
      [config(first.subject, { review_policy: 'after_close' })],
      /VALIDATION_ERROR/,
    )
    await denied(
      'save_quiz_draft',
      [
        first.quiz,
        first.cfg,
        [{ question_id: created[1].saved.id }],
        first.revision,
      ],
      /SUBJECT_MISMATCH/,
    )
    await identity('authenticated', uidB)
    await denied('list_my_questions', [first.bank])
    await denied('get_my_quiz_editor', [first.quiz])
    await denied('save_question', [first.bank, null, question(), null])
    await assert.rejects(
      db.query('select * from private.answer_keys'),
      /permission denied/,
    )
    await assert.rejects(
      db.query('select * from public.quiz_versions'),
      /permission denied/,
    )
    const publicDetail = await call('get_quiz_detail', [first.quiz])
    assert.equal(publicDetail.question_count, 1)
    for (const secret of [
      'answer_key',
      'explanation',
      'options',
      'content',
      'source_fingerprint',
    ])
      assert.ok(!JSON.stringify(publicDetail).includes(`"${secret}"`))
    await identity('anon')
    assert.equal((await call('list_public_quizzes')).length, 3)
    await denied('create_question_bank', [first.subject, 'Wrong', ''])
    await identity('authenticated', uidA)
    const noChange = await call('publish_quiz', [first.quiz, first.revision])
    assert.equal(noChange.unchanged, true)
    const changed = question('single_choice', {
      content: { blocks: [{ kind: 'math', text: 'x^2+1' }] },
    })
    await call('save_question', [
      first.bank,
      first.saved.id,
      changed,
      first.saved.revision,
    ])
    const second = await call('publish_quiz', [first.quiz, first.revision])
    assert.notEqual(second.version_id, first.version)
    // Privileged fixture inspection is only to assert the immutable snapshot, not to prove RLS.
    await identity('postgres')
    const original = (
      await db.query(
        'select content_snapshot from private.quiz_version_items where version_id=$1',
        [first.version],
      )
    ).rows[0].content_snapshot
    assert.deepEqual(original, first.q.content)
    await assert.rejects(
      db.query("update public.quiz_versions set title='tamper' where id=$1", [
        first.version,
      ]),
      /IMMUTABLE_VERSION/,
    )
    const normalized = (
      await db.query(
        "select private.normalize_answer(E'  HÀ  NỘI\\t',false) as value",
      )
    ).rows[0].value
    assert.equal(normalized, 'hà nội')
    await identity('authenticated', uidA)
    const unlisted = config(first.subject, { visibility: 'unlisted' })
    const revision = await call('save_quiz_draft', [
      first.quiz,
      unlisted,
      [{ question_id: first.saved.id }],
      second.revision,
    ])
    const unlistedPublished = await call('publish_quiz', [first.quiz, revision])
    const code = await call('rotate_quiz_code', [first.quiz, null])
    assert.match(code, /^[A-P]{32}$/)
    await identity('authenticated', uidB)
    await denied('get_quiz_detail', [first.quiz])
    assert.equal(
      (await call('redeem_quiz_code', [code.toLowerCase()])).ok,
      true,
    )
    assert.equal(
      (await call('get_quiz_detail', [first.quiz])).visibility,
      'unlisted',
    )
    await identity('authenticated', uidA)
    const expiringCode = await call('rotate_quiz_code', [
      first.quiz,
      new Date(Date.now() + 60000).toISOString(),
    ])
    await identity('postgres')
    await db.query(
      "update private.quiz_access_codes set expires_at=now()-interval '1 second' where quiz_id=$1",
      [first.quiz],
    )
    await identity('authenticated', uidB)
    assert.equal(
      (await call('redeem_quiz_code', [expiringCode])).error,
      'INVALID_OR_EXPIRED_CODE',
    )
    await identity('postgres')
    await db.query('delete from private.rate_limits where actor_id=$1', [uidB])
    await identity('authenticated', uidA)
    const code2 = await call('rotate_quiz_code', [first.quiz, null])
    assert.notEqual(code, code2)
    await identity('authenticated', uidB)
    await denied('get_quiz_detail', [first.quiz])
    assert.equal(
      (await call('redeem_quiz_code', [code])).error,
      'INVALID_OR_EXPIRED_CODE',
    )
    for (let index = 0; index < 4; index++)
      assert.equal(
        (await call('redeem_quiz_code', ['WRONG'])).error,
        'INVALID_OR_EXPIRED_CODE',
      )
    assert.equal(
      (await call('redeem_quiz_code', [code2])).error,
      'RATE_LIMITED',
    )
    await identity('anon')
    assert.equal((await call('list_public_quizzes')).length, 2)
    await identity('authenticated', uidA)
    await call('archive_question', [first.saved.id])
    await denied(
      'publish_quiz',
      [first.quiz, unlistedPublished.revision],
      /SOURCE_ARCHIVED/,
    )
    await call('archive_quiz', [first.quiz])
    await denied('get_quiz_detail', [first.quiz])
  } finally {
    await db.close()
  }
})
