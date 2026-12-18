import assert from 'node:assert/strict'
import { createHmac, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { examFixture, author, learner, other } from './exam-fixture.mjs'

test('Live Quiz gates a pinned round by membership, deadline and stored scores', async () => {
  const { db, identity, quiz, rpc } = await examFixture()
  try {
    const q = await quiz({ visibility: 'private' })
    const request = randomUUID()
    const room = await rpc('create_live_room', [q.id, 30, request])
    assert.equal(await rpc('create_live_room', [q.id, 30, request]), room)
    const lobby = await rpc('get_live_room', [room])
    assert.equal(lobby.phase, 'lobby')
    assert.match(lobby.code, /^[A-Z0-9]{12}$/)
    assert.equal((await rpc('list_live_source_quizzes'))[0].id, q.id)
    await identity(other)
    await assert.rejects(rpc('get_live_room', [room]), /NOT_FOUND/)
    assert.equal(
      (await db.query('select * from public.live_room_signals')).rows.length,
      0,
    )
    assert.deepEqual(await rpc('join_live_room', ['invalid']), {
      error: 'INVALID_OR_EXPIRED_CODE',
    })
    await identity(learner)
    assert.equal(
      (await rpc('join_live_room', [lobby.code.toLowerCase()])).room_id,
      room,
    )
    assert.equal((await rpc('join_live_room', [lobby.code])).room_id, room)
    const joined = await rpc('get_live_room', [room])
    assert.equal(joined.code, null)
    assert.equal(joined.member_count, 1)
    assert.equal(
      (await db.query('select revision from public.live_room_signals')).rows[0]
        .revision,
      joined.revision,
    )
    await assert.rejects(
      db.query('update public.live_room_signals set revision=200'),
      /permission denied/,
    )
    await assert.rejects(
      rpc('change_live_round', [room, joined.revision, 'next']),
      /FORBIDDEN/,
    )
    await identity(author)
    await assert.rejects(
      rpc('change_live_round', [room, lobby.revision, 'next']),
      /REVISION_CONFLICT/,
    )
    await rpc('change_live_round', [room, joined.revision, 'next'])
    await identity(other)
    assert.deepEqual(await rpc('join_live_room', [lobby.code]), {
      error: 'LIVE_ROOM_STARTED',
    })
    await identity(learner)
    const round = await rpc('get_live_room', [room])
    assert.equal(round.position, 1)
    assert.equal(round.phase, 'question')
    assert.equal(round.item.type, 'single_choice')
    assert.equal(round.ranking, null)
    assert.equal('answer_key' in round.item, false)
    await assert.rejects(
      rpc('answer_live_question', [room, 1, { option_ids: [randomUUID()] }]),
      /VALIDATION_ERROR/,
    )
    const correct = { option_ids: q.questions[0].answer_key.option_ids }
    assert.deepEqual(await rpc('answer_live_question', [room, 1, correct]), {
      position: 1,
      accepted: true,
    })
    assert.deepEqual(await rpc('answer_live_question', [room, 1, correct]), {
      position: 1,
      accepted: true,
    })
    await assert.rejects(
      rpc('answer_live_question', [
        room,
        1,
        { option_ids: [q.questions[0].options[1].id] },
      ]),
      /LIVE_ANSWER_LOCKED/,
    )
    assert.deepEqual(
      (await rpc('get_live_room', [room])).item.response,
      correct,
    )
    await identity(author)
    await rpc('change_live_round', [room, round.revision, 'close'])
    const between = await rpc('get_live_room', [room])
    assert.equal(between.phase, 'between')
    assert.equal(between.ranking[0].score, 2)
    await rpc('change_live_round', [room, between.revision, 'next'])
    await identity(null, 'postgres')
    await db.query(
      "update private.live_rooms set deadline=clock_timestamp()-interval '1 second' where id=$1",
      [room],
    )
    await identity(learner)
    await assert.rejects(
      rpc('answer_live_question', [
        room,
        2,
        { option_ids: q.questions[1].answer_key.option_ids },
      ]),
      /LIVE_ROUND_CLOSED/,
    )
    await identity(null, 'postgres')
    await db.query(
      "update public.quizzes set moderation_status='hidden' where id=$1",
      [q.id],
    )
    await db.query(
      "update public.quizzes set moderation_status='visible' where id=$1",
      [q.id],
    )
    await identity(learner)
    await assert.rejects(rpc('get_live_room', [room]), /NOT_FOUND/)
    assert.equal(
      (await db.query('select * from public.live_room_signals')).rows.length,
      0,
    )
  } finally {
    await db.close()
  }
})

test('a full Live Quiz room records a score for each of its 30 players', async () => {
  const { db, identity, quiz, rpc } = await examFixture()
  try {
    const q = await quiz()
    const room = await rpc('create_live_room', [q.id, 120, randomUUID()])
    const { code } = await rpc('get_live_room', [room])
    const players = Array.from({ length: 31 }, () => randomUUID())
    await identity(null, 'postgres')
    await db.query('insert into auth.users(id) select unnest($1::uuid[])', [
      players,
    ])
    for (const player of players.slice(0, 30)) {
      await identity(player)
      assert.equal((await rpc('join_live_room', [code])).room_id, room)
    }
    await identity(players[30])
    assert.deepEqual(await rpc('join_live_room', [code]), {
      error: 'LIVE_ROOM_FULL',
    })
    await identity(author)
    const lobby = await rpc('get_live_room', [room])
    assert.equal(lobby.member_count, 30)
    await rpc('change_live_round', [room, lobby.revision, 'next'])

    const response = { option_ids: q.questions[0].answer_key.option_ids }
    for (const player of players.slice(0, 30)) {
      await identity(player)
      assert.equal(
        (await rpc('answer_live_question', [room, 1, response])).accepted,
        true,
      )
    }
    await identity(author)
    const round = await rpc('get_live_room', [room])
    await rpc('change_live_round', [room, round.revision, 'close'])
    const result = await rpc('get_live_room', [room])
    assert.equal(result.ranking.length, 30)
    assert.ok(result.ranking.every(({ score }) => score === 2))
  } finally {
    await db.close()
  }
})

test('Flashcards are private and review retries do not defer the next review twice', async () => {
  const { db, identity, rpc } = await examFixture()
  try {
    await identity(learner)
    const args = [null, null, 'Toán', 'Mặt trước', 'Mặt sau', randomUUID()]
    const saved = await rpc('save_flashcard', args)
    assert.deepEqual(await rpc('save_flashcard', args), saved)
    assert.equal('owner_id' in saved, false)
    assert.equal((await rpc('list_flashcards', ['Toán', true])).due_count, 1)
    await identity(other)
    assert.deepEqual((await rpc('list_flashcards')).items, [])
    await assert.rejects(
      rpc('review_flashcard', [saved.id, saved.revision, 3]),
      /NOT_FOUND/,
    )
    await assert.rejects(
      rpc('delete_flashcard', [saved.id, saved.revision]),
      /NOT_FOUND/,
    )
    await identity(learner)
    const reviewed = await rpc('review_flashcard', [
      saved.id,
      saved.revision,
      3,
    ])
    assert.equal(reviewed.interval_days, 4)
    assert.ok(Date.parse(reviewed.due_at) > Date.now() + 3 * 86400000)
    assert.deepEqual(
      await rpc('review_flashcard', [saved.id, saved.revision, 3]),
      reviewed,
    )
    await assert.rejects(
      rpc('review_flashcard', [saved.id, reviewed.revision, 1]),
      /FLASHCARD_NOT_DUE/,
    )
    assert.equal((await rpc('list_flashcards', ['Toán', true])).total, 0)
    const updated = await rpc('save_flashcard', [
      saved.id,
      reviewed.revision,
      'Toán',
      'Đã sửa',
      'Mặt sau',
    ])
    assert.equal(updated.interval_days, 0)
    assert.equal((await rpc('list_flashcards', ['Toán', true])).total, 1)
    await rpc('delete_flashcard', [saved.id, updated.revision])
    assert.equal((await rpc('list_flashcards')).total, 0)
  } finally {
    await db.close()
  }
})

test('Live Quiz uses database receipt time even when execution continues past the deadline', async () => {
  const { db, identity, quiz, rpc } = await examFixture()
  try {
    const q = await quiz()
    const room = await rpc('create_live_room', [q.id, 30, randomUUID()])
    const lobby = await rpc('get_live_room', [room])
    await identity(learner)
    await rpc('join_live_room', [lobby.code])
    await identity(other)
    await rpc('join_live_room', [lobby.code])
    await identity(author)
    const ready = await rpc('get_live_room', [room])
    await rpc('change_live_round', [room, ready.revision, 'next'])

    await identity(null, 'postgres')
    await db.exec(`
      create function pg_temp.answer_after_wait(p_room uuid, p_actor uuid, p_response jsonb)
      returns jsonb language plpgsql as $$
      declare v_deadline timestamptz:=statement_timestamp()+interval '30 milliseconds';
      begin
        update private.live_rooms set deadline=v_deadline where id=p_room;
        perform set_config('request.jwt.claim.sub',p_actor::text,true);
        perform pg_sleep(0.06);
        if clock_timestamp()<=v_deadline then raise exception 'test did not cross deadline'; end if;
        return public.answer_live_question(p_room,1,p_response);
      end; $$;
    `)
    const answer = { option_ids: q.questions[0].answer_key.option_ids }
    const accepted = await db.query(
      'select pg_temp.answer_after_wait($1,$2,$3) as result',
      [room, learner, answer],
    )
    assert.deepEqual(accepted.rows[0].result, { position: 1, accepted: true })
    await identity(other)
    await assert.rejects(
      rpc('answer_live_question', [room, 1, answer]),
      /LIVE_ROUND_CLOSED/,
    )
  } finally {
    await db.close()
  }
})

test('first-round snapshots target eligible members and never contain grading data', async () => {
  const { db, identity, quiz, rpc } = await examFixture({ realtime: true })
  try {
    const q = await quiz({ visibility: 'private' })
    const room = await rpc('create_live_room', [q.id, 30, randomUUID()])
    const lobby = await rpc('get_live_room', [room])
    const topic = 'live-opening:' + room + ':' + learner
    for (const member of [learner, other]) {
      await identity(member)
      await rpc('join_live_room', [lobby.code])
    }

    await assert.rejects(
      rpc('open_live_first_question', [room, lobby.revision]),
      /FORBIDDEN/,
    )
    await identity(null, 'postgres')
    await db.query(
      "update public.profiles set status='suspended' where id=$1",
      [other],
    )
    assert.equal(
      (
        await db.query(
          "select * from realtime.messages where event='first_question'",
        )
      ).rows.length,
      0,
    )
    await identity(author)
    const ready = await rpc('get_live_room', [room])
    const opened = await rpc('open_live_first_question', [room, ready.revision])
    assert.equal(opened.phase, 'question')
    await identity(null, 'postgres')
    const messages = (
      await db.query(
        "select * from realtime.messages where event='first_question'",
      )
    ).rows
    assert.equal(messages.length, 1)
    const [message] = messages
    assert.equal(message.topic, topic)
    assert.equal(message.private, true)
    assert.deepEqual(message.payload.item, opened.item)
    assert.equal('answer_key' in message.payload.item, false)
    assert.equal('explanation' in message.payload.item, false)
    assert.equal(
      'response' in message.payload.item &&
        message.payload.item.response !== null,
      false,
    )
    await db.query("select set_config('test.realtime_topic',$1,false)", [topic])
    await identity(other)
    assert.equal(
      (
        await db.query(
          "select * from realtime.messages where event='first_question'",
        )
      ).rows.length,
      0,
    )
    await identity(learner)
    assert.equal(
      (
        await db.query(
          "select * from realtime.messages where event='first_question'",
        )
      ).rows.length,
      1,
    )
  } finally {
    await db.close()
  }
})

test('a relay receipt preserves the deadline and binds the answer to the authenticated player', async () => {
  const { db, identity, quiz, rpc } = await examFixture({ receipt: true })
  try {
    const q = await quiz()
    const room = await rpc('create_live_room', [q.id, 30, randomUUID()])
    const lobby = await rpc('get_live_room', [room])
    for (const member of [learner, other]) {
      await identity(member)
      await rpc('join_live_room', [lobby.code])
    }
    await identity(author)
    const ready = await rpc('get_live_room', [room])
    await rpc('change_live_round', [room, ready.revision, 'next'])

    const key = 'local-test-secret'
    await identity(null, 'postgres')
    await db.query('insert into vault.decrypted_secrets values($1,$2)', [
      'quizhub_live_answer_receipt',
      key,
    ])
    const { cutoff } = (
      await db.query(
        "update private.live_rooms set deadline=clock_timestamp()-interval '4 seconds', round_opened_at=clock_timestamp()-interval '8 seconds' where id=$1 returning floor(extract(epoch from deadline)*1000)::bigint as cutoff",
        [room],
      )
    ).rows[0]
    const deadline = Number(cutoff)
    const response = { option_ids: q.questions[0].answer_key.option_ids }
    const body = JSON.stringify({
      p_room_id: room,
      p_position: 1,
      p_response: response,
    })
    const sign = (ms, member, content = body) =>
      createHmac('sha256', key)
        .update(['quizhub-live-v1', ms, member, content].join('\n'))
        .digest('hex')
    const before = deadline - 20
    const signature = sign(before, learner)
    const submit = (...args) => rpc('answer_live_question_with_receipt', args)

    await identity(other)
    await assert.rejects(
      submit(body, before, signature),
      /LIVE_RECEIPT_INVALID/,
    )
    await assert.rejects(
      submit(body, deadline + 20, sign(deadline + 20, other)),
      /LIVE_ROUND_CLOSED/,
    )
    await identity(learner)
    await assert.rejects(
      rpc('answer_live_question', [room, 1, response]),
      /LIVE_ROUND_CLOSED/,
    )
    await assert.rejects(
      submit(body + ' ', before, signature),
      /LIVE_RECEIPT_INVALID/,
    )
    await assert.rejects(
      submit(body, before - 1, signature),
      /LIVE_RECEIPT_INVALID/,
    )
    await assert.rejects(
      submit(body, before - 4000, sign(before - 4000, learner)),
      /LIVE_ROUND_CLOSED/,
    )
    await assert.rejects(
      submit(body, before - 9000, sign(before - 9000, learner)),
      /LIVE_RECEIPT_EXPIRED/,
    )
    assert.deepEqual(await submit(body, before, signature), {
      position: 1,
      accepted: true,
    })
    assert.deepEqual(await submit(body, before, signature), {
      position: 1,
      accepted: true,
    })
  } finally {
    await db.close()
  }
})

test('closing at the deadline keeps timely receipts and publishes the ranking once settled', async () => {
  const { db, identity, quiz, rpc } = await examFixture({
    receipt: true,
    realtime: true,
  })
  try {
    const q = await quiz()
    const room = await rpc('create_live_room', [q.id, 30, randomUUID()])
    const { code } = await rpc('get_live_room', [room])
    for (const member of [learner, other]) {
      await identity(member)
      await rpc('join_live_room', [code])
    }
    await identity(author)
    const lobby = await rpc('get_live_room', [room])
    const round = await rpc('open_live_first_question', [room, lobby.revision])

    const key = 'local-test-secret'
    await identity(null, 'postgres')
    await db.query('insert into vault.decrypted_secrets values($1,$2)', [
      'quizhub_live_answer_receipt',
      key,
    ])
    const { cutoff } = (
      await db.query(
        `
      update private.live_rooms set
        deadline=date_trunc('milliseconds', clock_timestamp()-interval '2 seconds'),
        round_opened_at=clock_timestamp()-interval '5 seconds'
      where id=$1 returning (extract(epoch from deadline)*1000)::bigint as cutoff
    `,
        [room],
      )
    ).rows[0]

    const response = { option_ids: q.questions[0].answer_key.option_ids }
    function submit(member, position, answer, ms) {
      const body = JSON.stringify({
        p_room_id: room,
        p_position: position,
        p_response: answer,
      })
      const signature = createHmac('sha256', key)
        .update(['quizhub-live-v1', ms, member, body].join('\n'))
        .digest('hex')
      return rpc('answer_live_question_with_receipt', [body, ms, signature])
    }
    await identity(author)
    const pending = await rpc('publish_live_ranking', [
      room,
      round.revision,
      'close',
    ])
    assert.equal(pending.phase, 'settling')
    assert.equal(pending.ranking, null)
    assert.equal(Date.parse(pending.settles_at), Number(cutoff) + 10000)
    await assert.rejects(
      rpc('change_live_round', [room, pending.revision, 'next']),
      /LIVE_RANKING_PENDING/,
    )

    await identity(learner)
    const before = Number(cutoff) - 300
    assert.deepEqual(await submit(learner, 1, response, before), {
      position: 1,
      accepted: true,
    })
    assert.deepEqual(await submit(learner, 1, response, before), {
      position: 1,
      accepted: true,
    })
    const waiting = await rpc('get_live_room', [room])
    assert.equal(waiting.phase, 'settling')
    assert.equal(waiting.ranking, null)
    assert.equal(waiting.item, null)
    await identity(other)
    await assert.rejects(
      submit(other, 1, response, Number(cutoff)),
      /LIVE_ROUND_CLOSED/,
    )
    await assert.rejects(
      rpc('answer_live_question', [room, 1, response]),
      /LIVE_ROUND_CLOSED/,
    )

    await identity(null, 'postgres')
    const settlementSignal = (
      await db.query(`
      select payload from realtime.messages
      where event='room_changed' and payload->>'phase'='settling'
    `)
    ).rows[0].payload
    assert.deepEqual(Object.keys(settlementSignal).sort(), [
      'phase',
      'position',
      'revision',
      'server_now',
      'settles_at',
    ])
    assert.equal(settlementSignal.revision, pending.revision)
    await db.query(
      "update private.live_rooms set ranking_ready_at=clock_timestamp()-interval '1 ms' where id=$1",
      [room],
    )
    await identity(learner)
    const settled = await rpc('get_live_room', [room])
    assert.equal(settled.phase, 'between')
    assert.equal(settled.revision, pending.revision + 1)
    assert.deepEqual(
      settled.ranking.map(({ score, you }) => [score, you]),
      [
        [2, true],
        [0, false],
      ],
    )
    assert.equal(
      (await rpc('get_live_room', [room])).revision,
      settled.revision,
    )
    await identity(other)
    await assert.rejects(
      submit(other, 1, response, before),
      /LIVE_ROUND_CLOSED/,
    )

    // Ending an open room early uses the host's cutoff, even when the original deadline is later.
    await identity(author)
    await rpc('change_live_round', [room, settled.revision, 'next'])
    const second = await rpc('get_live_room', [room])
    const finishing = await rpc('publish_live_ranking', [
      room,
      second.revision,
      'finish',
    ])
    assert.equal(finishing.phase, 'settling')
    await identity(null, 'postgres')
    const earlyCutoff = Number(
      (
        await db.query(
          'select ceil(extract(epoch from round_closed_at)*1000)::bigint as cutoff from private.live_rooms where id=$1',
          [room],
        )
      ).rows[0].cutoff,
    )
    assert.ok(earlyCutoff < Date.parse(second.deadline))
    await identity(other)
    const secondAnswer = { option_ids: q.questions[1].answer_key.option_ids }
    await assert.rejects(
      submit(other, 2, secondAnswer, earlyCutoff),
      /LIVE_ROUND_CLOSED/,
    )
    await identity(null, 'postgres')
    const broadcasts = (
      await db.query(
        "select payload from realtime.messages where event='round_ranking'",
      )
    ).rows
    assert.equal(broadcasts.length, 2)
    assert.ok(
      broadcasts.every(({ payload }) => payload.revision === settled.revision),
    )
  } finally {
    await db.close()
  }
})

test('published ranking uses stored scores and goes only to eligible members', async () => {
  const { db, identity, quiz, rpc } = await examFixture({ realtime: true })
  try {
    const suspended = randomUUID()
    await db.query('insert into auth.users(id) values($1)', [suspended])
    const q = await quiz()
    const room = await rpc('create_live_room', [q.id, 30, randomUUID()])
    const lobby = await rpc('get_live_room', [room])
    for (const member of [learner, other, suspended]) {
      await identity(member)
      await rpc('join_live_room', [lobby.code])
    }
    await identity(author)
    const ready = await rpc('get_live_room', [room])
    const first = await rpc('open_live_first_question', [room, ready.revision])
    await identity(learner)
    await rpc('answer_live_question', [
      room,
      1,
      { option_ids: q.questions[0].answer_key.option_ids },
    ])
    await assert.rejects(
      rpc('publish_live_ranking', [room, first.revision, 'close']),
      /FORBIDDEN/,
    )
    await identity(null, 'postgres')
    await db.query(
      "update public.profiles set status='suspended' where id=$1",
      [suspended],
    )
    await identity(author)
    const pending = await rpc('publish_live_ranking', [
      room,
      first.revision,
      'close',
    ])
    assert.equal(pending.phase, 'settling')
    assert.equal(pending.ranking, null)
    await identity(null, 'postgres')
    assert.equal(
      (
        await db.query(
          "select * from realtime.messages where event='round_ranking'",
        )
      ).rows.length,
      0,
    )
    await db.query(
      "update private.live_rooms set ranking_ready_at=clock_timestamp()-interval '1 ms' where id=$1",
      [room],
    )
    await identity(author)
    const ranking = await rpc('get_live_room', [room])
    assert.equal(ranking.phase, 'between')
    assert.deepEqual(
      ranking.ranking.map((x) => x.score),
      [2, 0],
    )
    assert.ok(ranking.ranking.every((row) => !row.you))
    await identity(null, 'postgres')
    const messages = (
      await db.query(
        "select * from realtime.messages where event='round_ranking'",
      )
    ).rows
    assert.equal(messages.length, 2)
    const self = messages.find(
      (row) => row.topic === 'live-opening:' + room + ':' + learner,
    )
    assert.equal(self.private, true)
    assert.equal(self.payload.you_index, 0)
    assert.deepEqual(
      self.payload.ranking,
      ranking.ranking.map(({ name, score }) => ({ name, score })),
    )
    assert.deepEqual(Object.keys(self.payload.ranking[0]).sort(), [
      'name',
      'score',
    ])
    assert.equal(
      messages.some((row) => row.topic.endsWith(':' + suspended)),
      false,
    )
    await db.query("select set_config('test.realtime_topic',$1,false)", [
      self.topic,
    ])
    await identity(other)
    assert.equal(
      (
        await db.query(
          "select * from realtime.messages where event='round_ranking'",
        )
      ).rows.length,
      0,
    )
    await identity(learner)
    assert.equal(
      (
        await db.query(
          "select * from realtime.messages where event='round_ranking'",
        )
      ).rows.length,
      1,
    )
    const fallback = await rpc('get_live_room', [room])
    assert.deepEqual(
      fallback.ranking,
      ranking.ranking.map((row, index) => ({ ...row, you: index === 0 })),
    )
    await identity(author)
    assert.equal(
      (await rpc('publish_live_ranking', [room, ranking.revision, 'finish']))
        .phase,
      'finished',
    )
  } finally {
    await db.close()
  }
})
