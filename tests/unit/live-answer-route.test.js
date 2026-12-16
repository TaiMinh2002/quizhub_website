import { afterEach, expect, test, vi } from 'vitest'
import { submitLiveAnswer } from '../../src/features/live/submitLiveAnswer'
import { rpc } from '../../src/lib/rpc'

vi.mock('../../src/lib/rpc', () => ({
  rpc: vi.fn(async () => ({ accepted: true })),
}))
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: { access_token: 'test-token' } },
      })),
    },
  },
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

test('only answers near the deadline use the enabled receipt relay', async () => {
  vi.stubEnv('VITE_LIVE_RECEIPT_RELAY', 'true')
  const fetch = vi.fn(async () => Response.json({ accepted: true }))
  vi.stubGlobal('fetch', fetch)
  const params = {
    p_room_id: 'test-room',
    p_position: 1,
    p_response: { value: true },
  }
  const timing = (remaining) => {
    const serverMs = Date.now()
    return {
      deadline: new Date(serverMs + remaining).toISOString(),
      anchor: { monotonicMs: performance.now(), serverMs },
    }
  }
  await submitLiveAnswer(params, timing(2300))
  expect(rpc).toHaveBeenCalledWith('answer_live_question', params)
  expect(fetch).not.toHaveBeenCalled()
  await submitLiveAnswer(params, timing(120))
  expect(fetch).toHaveBeenCalledWith(
    '/api/live-answer',
    expect.objectContaining({
      body: JSON.stringify(params),
      headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
    }),
  )
  expect(rpc).toHaveBeenCalledTimes(1)
  vi.stubEnv('VITE_LIVE_RECEIPT_RELAY', 'false')
  await submitLiveAnswer(params, timing(120))
  expect(rpc).toHaveBeenCalledTimes(2)
})
