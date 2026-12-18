// @vitest-environment node
import { Buffer } from 'node:buffer'
import { createHmac } from 'node:crypto'
import { afterEach, expect, test, vi } from 'vitest'
import { onRequestPost } from '../../functions/api/live-answer'

const trace = '34de8410-0da8-4142-ad05-88b40c3c352a'
const actor = '0c65c680-df6e-4128-afbc-e94805b081c5'
const jwt =
  'header.' +
  Buffer.from(JSON.stringify({ sub: actor })).toString('base64url') +
  '.signature'
const secret = 'local-test-signing-key'
const payload = '{"p_response":{"text":"private-answer"}}'
const relay = JSON.stringify({
  url: 'https://example.test',
  key: 'test-key',
  secret,
})

function request(body = payload) {
  return new Request('https://example.test/api/live-answer', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + jwt, 'X-QuizHub-Trace': trace },
    body,
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('preview logs correlate stages while the signature keeps the original receipt time', async () => {
  let clock = 1000
  vi.spyOn(Date, 'now').mockImplementation(() => clock++)
  const logs = vi.spyOn(console, 'info').mockImplementation(() => {})
  let stamped
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options) => {
      expect(url).toMatch(/answer_live_question_with_receipt$/)
      expect(options.headers['X-QuizHub-Trace']).toBe(trace)
      stamped = JSON.parse(options.body)
      return Response.json(
        { message: 'LIVE_ROUND_CLOSED' },
        {
          status: 400,
          headers: {
            'X-QuizHub-dbStatementAt': '100000000001',
            'X-QuizHub-dbFinishedAt': '100000000010',
          },
        },
      )
    }),
  )
  const response = await onRequestPost({
    request: request(),
    env: { QUIZHUB_LIVE_ANSWER_RELAY: relay, QUIZHUB_LIVE_ANSWER_TIMING: '1' },
  })
  const text = logs.mock.calls[0][0]
  const record = JSON.parse(text)
  expect(record).toMatchObject({
    event: 'live_answer_timing',
    traceId: trace,
    status: 400,
    outcome: 'upstream_response',
    bodyReceivedAt: stamped.p_received_ms,
  })
  expect(record.workerEnteredAt).toBeLessThan(record.bodyReceivedAt)
  expect(record.bodyReceivedAt).toBeLessThan(record.receiptSignedAt)
  expect(record.receiptSignedAt).toBeLessThan(record.upstreamStartedAt)
  expect(record.upstreamStartedAt).toBeLessThan(record.upstreamCompletedAt)
  expect(stamped.p_signature).toBe(
    createHmac('sha256', secret)
      .update(
        ['quizhub-live-v1', stamped.p_received_ms, actor, payload].join('\n'),
      )
      .digest('hex'),
  )
  expect(response.headers.get('X-QuizHub-Trace')).toBe(trace)
  expect(response.headers.get('X-QuizHub-dbStatementAt')).toBe('100000000001')
  expect(response.headers.get('X-QuizHub-dbFinishedAt')).toBe('100000000010')
  expect(response.headers.get('X-QuizHub-receiptSignedAt')).toBe(
    String(record.receiptSignedAt),
  )
  expect(await response.json()).toEqual({ message: 'LIVE_ROUND_CLOSED' })
  for (const privateValue of [
    actor,
    jwt,
    secret,
    'private-answer',
    stamped.p_signature,
  ])
    expect(text).not.toContain(privateValue)
})

test('no timing data is emitted without the binding, and invalid bodies never produce a receipt', async () => {
  const logs = vi.spyOn(console, 'info').mockImplementation(() => {})
  const fetch = vi.fn(async () => Response.json({ accepted: true }))
  vi.stubGlobal('fetch', fetch)
  const response = await onRequestPost({
    request: request(),
    env: { QUIZHUB_LIVE_ANSWER_RELAY: relay },
  })
  expect(response.headers.get('X-QuizHub-Trace')).toBeNull()
  expect(fetch.mock.calls[0][1].headers['X-QuizHub-Trace']).toBeUndefined()
  expect(logs).not.toHaveBeenCalled()
  const rejected = await onRequestPost({
    request: request('x'.repeat(4097)),
    env: { QUIZHUB_LIVE_ANSWER_RELAY: relay, QUIZHUB_LIVE_ANSWER_TIMING: '1' },
  })
  expect(rejected.status).toBe(400)
  expect(JSON.parse(logs.mock.calls[0][0])).toMatchObject({
    bodyReceivedAt: null,
    receiptSignedAt: null,
    outcome: 'invalid_body',
  })
  expect(fetch).toHaveBeenCalledTimes(1)
})
