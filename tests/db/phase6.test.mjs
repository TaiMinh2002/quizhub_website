import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { examFixture, author, learner, other } from './exam-fixture.mjs'
async function staff(f, id = other, role = 'moderator') {
  await f.identity(null, 'postgres')
  await f.db.query('update public.profiles set role=$2 where id=$1', [id, role])
  await f.identity(id)
}
async function done(f, q) {
  await f.identity(learner)
  const a = await f.rpc('start_attempt', [q.id, randomUUID()])
  const p = await f.rpc('get_attempt', [a.attempt_id])
  await f.rpc('submit_attempt', [a.attempt_id, p.revision, []])
  return a.attempt_id
}
test('Phase 6 scoped moderation, report lifecycle, review persistence and safe staff audit', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz(),
      secret = await f.quiz({ visibility: 'private' })
    await done(f, q)
    const review = await f.rpc('upsert_review', [
      q.id,
      2,
      '<img onerror=alert(1)>',
    ])
    const report = await f.rpc('create_report', [
      q.id,
      'inappropriate',
      'Review text',
      null,
      review,
    ])
    await assert.rejects(f.rpc('get_admin_metrics'), /FORBIDDEN/)
    await staff(f)
    const metrics = await f.rpc('get_admin_metrics')
    assert.equal(metrics.open_reports, 1)
    assert.equal(
      (await f.rpc('list_admin_reports', [0, 24, 'open', 'review']))[0].id,
      report,
    )
    const detail = await f.rpc('get_moderation_report', [report])
    assert.equal(detail.context.id, review)
    for (const key of [
      'reporter_id',
      'answer_key',
      'key_snapshot',
      'response',
      'owner_id',
      'code_hash',
    ])
      assert.ok(!JSON.stringify(detail).includes(`"${key}"`))
    await assert.rejects(f.rpc('get_my_quiz_editor', [secret.id]), /NOT_FOUND/)
    await assert.rejects(
      f.rpc('moderate_quiz', [
        secret.id,
        'hidden',
        'No report or public access',
        'visible',
      ]),
      /NOT_FOUND/,
    )
    await f.rpc('moderate_review', [
      review,
      'hidden',
      'Inappropriate content',
      'visible',
    ])
    await assert.rejects(
      f.rpc('moderate_review', [
        review,
        'visible',
        'Stale moderator decision',
        'visible',
      ]),
      /REVISION_CONFLICT/,
    )
    await f.rpc('resolve_report', [
      report,
      'in_review',
      'Checking the content',
      'open',
    ])
    await assert.rejects(
      f.rpc('resolve_report', [report, 'resolved', 'Stale queue item', 'open']),
      /REVISION_CONFLICT/,
    )
    await f.rpc('resolve_report', [
      report,
      'resolved',
      'Review hidden by moderator',
      'in_review',
    ])
    assert.equal(
      (await f.rpc('list_moderation_content', ['review']))[0].id,
      review,
    )
    await assert.rejects(f.rpc('list_audit_logs'), /FORBIDDEN/)
    await assert.rejects(f.rpc('get_platform_usage'), /FORBIDDEN/)
    await f.identity(learner)
    await f.rpc('upsert_review', [q.id, 5, 'Updated but stays hidden'])
    assert.equal((await f.rpc('list_quiz_reviews', [q.id])).items.length, 0)
    assert.equal((await f.rpc('list_my_reports'))[0].status, 'resolved')
    await staff(f)
    await f.rpc('moderate_review', [
      review,
      'visible',
      'Corrected after review',
      'hidden',
    ])
    assert.equal((await f.rpc('list_quiz_reviews', [q.id])).items.length, 1)
    assert.ok(
      (await f.rpc('list_moderation_audit')).every((x) =>
        ['moderate_review', 'resolve_report'].includes(x.action),
      ),
    )
    await staff(f, other, 'admin')
    const usage = await f.rpc('get_platform_usage')
    assert.equal(usage.limits.versions_per_quiz, 100)
    assert.ok(usage.database_bytes >= 0)
    await f.identity(null, 'anon')
    await assert.rejects(f.rpc('list_admin_reports'), /permission denied/)
  } finally {
    await f.db.close()
  }
})
test('Phase 6 reported private item preview has no secret; repeated hide/unhide cannot revive earlier attempts', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({ visibility: 'private', max_attempts: 3 }),
      pub = await f.quiz({ max_attempts: 3 })
    // A released private attempt created by its owner can report a specific snapshot.
    await f.identity(author)
    const own = await f.rpc('start_attempt', [q.id, randomUUID()])
    const p = await f.rpc('get_attempt', [own.attempt_id])
    await f.rpc('submit_attempt', [own.attempt_id, p.revision, []])
    const r = await f.rpc('get_attempt_result', [own.attempt_id])
    await f.identity(null, 'postgres')
    const item = (
      await f.db.query(
        'select version_item_id from private.attempt_items where id=$1',
        [r.items[0].id],
      )
    ).rows[0].version_item_id
    await f.identity(author)
    const report = await f.rpc('create_report', [
      q.id,
      'wrong_answer',
      'Check released item',
      item,
      null,
    ])
    await f.identity(learner)
    const started = await f.rpc('start_attempt', [pub.id, randomUUID()])
    const payload = await f.rpc('get_attempt', [started.attempt_id])
    const bool = payload.items.find((i) => i.type === 'true_false')
    await f.rpc('save_attempt_answers', [
      started.attempt_id,
      payload.revision,
      [
        {
          attempt_item_id: bool.id,
          response: { value: false },
          flagged: false,
        },
      ],
    ])
    await staff(f)
    const preview = await f.rpc('get_moderation_report', [report])
    assert.ok(preview.context.content)
    assert.ok(!JSON.stringify(preview).includes('answer_key'))
    await f.rpc('moderate_quiz', [
      pub.id,
      'hidden',
      'Reported public content',
      'visible',
    ])
    await f.identity(null, 'postgres')
    const cutoff = (
      await f.db.query(
        'select min(revoked_at) as t from private.quiz_restrictions where quiz_id=$1',
        [pub.id],
      )
    ).rows[0].t
    await staff(f)
    await f.rpc('moderate_quiz', [
      pub.id,
      'visible',
      'Content corrected by owner',
      'hidden',
    ])
    await f.rpc('moderate_quiz', [
      pub.id,
      'hidden',
      'Second moderation action',
      'visible',
    ])
    await f.rpc('moderate_quiz', [
      pub.id,
      'visible',
      'Second correction accepted',
      'hidden',
    ])
    await f.identity(learner)
    const old = await f.rpc('get_attempt', [started.attempt_id])
    assert.equal(old.status, 'expired')
    assert.equal(old.score_10, 1)
    await f.identity(null, 'postgres')
    assert.equal(
      Number(
        (
          await f.db.query(
            'select revoked_at from private.quiz_attempts where id=$1',
            [started.attempt_id],
          )
        ).rows[0].revoked_at,
      ),
      Number(cutoff),
    )
    await f.identity(learner)
    const next = await f.rpc('start_attempt', [pub.id, randomUUID()])
    assert.notEqual(next.attempt_id, started.attempt_id)
    await staff(f)
    await f.rpc('moderate_quiz', [
      pub.id,
      'hidden',
      'Block second attempt',
      'visible',
    ])
    assert.equal(
      (await f.rpc('finalize_moderated_quiz', [pub.id, 1])).finalized,
      1,
    )
    await f.identity(learner)
    assert.equal(
      (await f.rpc('get_attempt_result', [next.attempt_id])).review_available,
      false,
    )
    await assert.rejects(f.rpc('get_quiz_detail', [pub.id]), /NOT_FOUND/)
  } finally {
    await f.db.close()
  }
})
test('Phase 6 suspension cutoff survives reactivation, taxonomy deactivation stops new starts and retained version quota', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({ max_attempts: 3 })
    await f.identity(learner)
    const a = await f.rpc('start_attempt', [q.id, randomUUID()])
    await staff(f, other, 'admin')
    await f.rpc('admin_set_user_status', [learner, 'suspended'])
    await f.rpc('admin_set_user_status', [learner, 'active'])
    await f.identity(learner)
    assert.equal((await f.rpc('get_attempt', [a.attempt_id])).status, 'expired')
    assert.equal(
      (await f.rpc('start_attempt', [q.id, randomUUID()])).status,
      'in_progress',
    )
    await f.identity(null, 'postgres')
    await f.db.query('update public.subjects set is_active=false where id=$1', [
      q.config.subject_id,
    ])
    await f.identity(author)
    assert.equal(
      (await f.rpc('start_attempt', [q.id, randomUUID()])).error,
      'INVALID_SUBJECT',
    )
    await f.identity(null, 'postgres')
    await f.db.query('update public.subjects set is_active=true where id=$1', [
      q.config.subject_id,
    ])
    // Synthetic retained versions for the quota boundary; no attempts reference these fixture-only rows.
    await f.db.query(
      "insert into public.quiz_versions select (jsonb_populate_record(null::public.quiz_versions,to_jsonb(v)||jsonb_build_object('id',gen_random_uuid(),'version_no',n))).* from public.quiz_versions v cross join generate_series(2,100)n where v.id=$1",
      [q.version_id],
    )
    await f.identity(author)
    assert.equal(
      (await f.rpc('publish_quiz', [q.id, q.revision])).unchanged,
      true,
    )
    const e = await f.rpc('get_my_quiz_editor', [q.id])
    const rev = await f.rpc('save_quiz_draft', [
      q.id,
      { ...e.config, title: 'Version beyond limit' },
      e.items.map((i) => ({ question_id: i.id })),
      e.revision,
    ])
    await assert.rejects(f.rpc('publish_quiz', [q.id, rev]), /QUOTA_EXCEEDED/)
  } finally {
    await f.db.close()
  }
})
test('Phase 6 restoring a teacher role does not revive assignments started before revocation', async () => {
  const f = await examFixture()
  try {
    const q = await f.quiz({ max_attempts: 3 })
    await staff(f, author, 'teacher')
    const c = await f.rpc('create_class', ['Role revocation class']),
      code = await f.rpc('rotate_class_code', [c])
    await f.identity(learner)
    await f.rpc('join_class', [code])
    await f.identity(author)
    const a = await f.rpc('create_assignment', [
      c,
      q.version_id,
      'Pinned role fixture',
      null,
      new Date(Date.now() + 1800000).toISOString(),
    ])
    await f.identity(learner)
    const old = await f.rpc('start_attempt', [q.id, randomUUID(), a])
    await staff(f, other, 'admin')
    await f.rpc('admin_set_user_role', [author, 'member'])
    await f.rpc('admin_set_user_role', [author, 'teacher'])
    await assert.rejects(f.rpc('get_assignment_results', [a]), /FORBIDDEN/)
    await f.identity(learner)
    assert.equal(
      (await f.rpc('get_assignment_detail', [a])).resumable_attempt_id,
      null,
    )
    assert.equal(
      (await f.rpc('get_attempt', [old.attempt_id])).status,
      'expired',
    )
    assert.notEqual(
      (await f.rpc('start_attempt', [q.id, randomUUID(), a])).attempt_id,
      old.attempt_id,
    )
  } finally {
    await f.db.close()
  }
})
