import { test, expect } from '@playwright/test'

const user = {
  id: '30000000-0000-4000-8000-000000000001',
  email: 'member@example.test',
  role: 'authenticated',
}
const profile = {
  id: user.id,
  display_name: 'Người chơi',
  role: 'member',
  status: 'active',
}
const roomId = '30000000-0000-4000-8000-000000000002'
const cardId = '30000000-0000-4000-8000-000000000003'
const origin = 'http://127.0.0.1:54329'

async function signInFixture(page, next, handler) {
  await page.route(origin + '/**', async (route) => {
    const request = route.request()
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers':
        'authorization,apikey,content-type,x-client-info,x-supabase-api-version,x-supabase-client-platform,x-supabase-client-platform-version,x-supabase-client-runtime,x-supabase-client-runtime-version',
      'access-control-allow-methods': 'GET, POST, OPTIONS, HEAD',
    }
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    const endpoint = new URL(request.url()).pathname.split('/').at(-1)
    const params = request.method() === 'POST' ? request.postDataJSON() : null
    let data
    if (endpoint === 'token')
      data = {
        user,
        access_token: 'fixture-token',
        refresh_token: 'fixture-refresh',
        expires_in: 3600,
        token_type: 'bearer',
      }
    else if (endpoint === 'get_my_profile') data = profile
    else data = handler(endpoint, params) ?? []
    return route.fulfill({ headers, json: data })
  })
  await page.goto('/login?returnTo=' + encodeURIComponent(next))
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill('fixture-password')
  await page.getByRole('button', { name: 'Đăng nhập bằng email' }).click()
  await expect(page).toHaveURL((url) => url.pathname === next)
}

test('join Live Quiz, submit only the current round and refresh after a Realtime update', async ({
  page,
}) => {
  let phase = 'lobby'
  let reads = 0
  const channels = new Map()
  const item = {
    id: 'question',
    type: 'true_false',
    content: { blocks: [{ kind: 'text', text: 'Hà Nội là thủ đô Việt Nam.' }] },
    options: [],
    response: null,
  }
  let answer
  let socket
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    socket = ws
    ws.onMessage((message) => {
      const payload = JSON.parse(message)
      const isArray = Array.isArray(payload)
      const [channelJoinRef, ref, topic, event, body] = isArray
        ? payload
        : [
            payload.join_ref,
            payload.ref,
            payload.topic,
            payload.event,
            payload.payload,
          ]
      if (event === 'phx_join') {
        const joinRef = channelJoinRef
        channels.set(topic, { isArray, joinRef, config: body.config })
        const data = { status: 'ok', response: {} }
        socket.send(
          JSON.stringify(
            isArray
              ? [joinRef, ref, topic, 'phx_reply', data]
              : {
                  join_ref: joinRef,
                  ref,
                  topic,
                  event: 'phx_reply',
                  payload: data,
                },
          ),
        )
      }
    })
  })
  await signInFixture(page, '/live', (endpoint, params) => {
    if (endpoint === 'join_live_room') {
      expect(params.p_code).toBe('ABCDEF123456')
      return { room_id: roomId }
    }
    if (endpoint === 'get_live_room') {
      reads++
      return {
        id: roomId,
        title: 'Đề nhanh',
        phase,
        position: phase === 'lobby' ? 0 : 1,
        count: 1,
        revision: { lobby: 3, question: 4, finished: 5 }[phase],
        is_host: false,
        member_count: 1,
        server_now: new Date().toISOString(),
        deadline: new Date(Date.now() + 20000).toISOString(),
        item: phase === 'question' ? { ...item, response: answer } : null,
        ranking:
          phase === 'finished'
            ? [{ name: 'Người chơi', score: 1, you: true }]
            : null,
      }
    }
    if (endpoint === 'answer_live_question') {
      expect(params.p_room_id).toBe(roomId)
      expect(params.p_position).toBe(1)
      answer = params.p_response
      return { accepted: true, position: 1 }
    }
  })
  await page.getByLabel('Mã phòng').fill('ABCDEF123456')
  await page.getByRole('button', { name: 'Vào phòng' }).click()
  await expect(page.getByRole('heading', { name: 'Phòng chờ' })).toBeVisible()
  const roomTopic = 'realtime:live-room:v2:' + roomId
  const personalTopic = 'realtime:live-opening:' + roomId + ':' + user.id
  await expect.poll(() => channels.size).toBe(2)
  await expect.poll(() => reads).toBeGreaterThanOrEqual(2)
  const send = (topic, event, payload) => {
    const { isArray, joinRef, config } = channels.get(topic)
    expect(config.private).toBe(true)
    const update = { type: 'broadcast', event, payload }
    socket.send(
      JSON.stringify(
        isArray
          ? [joinRef, null, topic, 'broadcast', update]
          : { topic, event: 'broadcast', payload: update },
      ),
    )
  }
  const readsBeforeOpening = reads
  phase = 'question'
  send(roomTopic, 'room_changed', { revision: 4, opening: true })
  send(personalTopic, 'first_question', {
    revision: 4,
    deadline: new Date(Date.now() + 20000).toISOString(),
    server_now: new Date().toISOString(),
    item,
  })
  await expect(page.getByRole('heading', { name: 'Câu 1/1' })).toBeVisible()
  expect(reads).toBe(readsBeforeOpening)
  await page.getByRole('radio', { name: 'Đúng' }).check()
  await page.getByRole('button', { name: 'Gửi trả lời' }).click()
  await expect(page.getByText('Đã nhận câu trả lời.')).toBeVisible()
  expect(answer).toEqual({ value: true })
  await expect.poll(() => reads).toBeGreaterThan(readsBeforeOpening)
  const readsBeforeRanking = reads
  phase = 'finished'
  send(roomTopic, 'room_changed', { revision: 5, ranking: true })
  send(personalTopic, 'round_ranking', {
    phase,
    position: 1,
    revision: 5,
    ranking: [{ name: 'Người chơi', score: 1 }],
    you_index: 0,
  })
  await expect(
    page.getByRole('heading', { name: 'Kết quả cuối cùng' }),
  ).toBeVisible()
  await expect(page.getByText('Người chơi (bạn) · 1 điểm')).toBeVisible()
  expect(reads).toBe(readsBeforeRanking)
})

test('create and review a flashcard, hiding the back until it is flipped', async ({
  page,
}) => {
  let card
  let rating
  await signInFixture(page, '/flashcards', (endpoint, params) => {
    if (endpoint === 'list_flashcards') {
      const items = card && (!params.p_due_only || rating == null) ? [card] : []
      return {
        items,
        total: items.length,
        deck: 'Toán',
        decks: card ? ['Toán'] : [],
        due_count: rating == null ? items.length : 0,
        next_due_at: rating == null ? null : '2030-01-01T00:00:00Z',
      }
    }
    if (endpoint === 'save_flashcard') {
      card = {
        id: cardId,
        deck: params.p_deck,
        front: params.p_front,
        back: params.p_back,
        revision: 1,
        due_at: '2026-12-16T00:00:00Z',
      }
      return card
    }
    if (endpoint === 'review_flashcard') {
      expect(params).toEqual({ p_id: cardId, p_rating: 2, p_revision: 1 })
      rating = params.p_rating
      return card
    }
  })
  await page.getByRole('button', { name: 'Tạo thẻ', exact: true }).click()
  await page.getByLabel('Tên bộ thẻ').fill('Toán')
  await page.getByLabel('Mặt trước').fill('7 × 8')
  await page.getByLabel('Mặt sau').fill('56 đơn vị')
  await page.getByRole('button', { name: 'Lưu thẻ' }).click()
  await expect(page.getByText('7 × 8', { exact: true })).toBeVisible()
  await expect(page.getByText('56 đơn vị')).toHaveCount(0)
  await page.getByRole('button', { name: 'Lật thẻ' }).click()
  await expect(page.getByText('56 đơn vị')).toBeVisible()
  await page.getByRole('button', { name: 'Nhớ', exact: true }).click()
  await expect(
    page.getByText('Không có thẻ cần ôn lúc này.', { exact: false }),
  ).toBeVisible()
  expect(rating).toBe(2)
})
