const maxBytes = 4096
const encoder = new TextEncoder()
const responseHeaders = { 'Cache-Control': 'no-store' }
const uuidPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

function failure(status, message) {
  return Response.json({ message }, { status, headers: responseHeaders })
}

function readSubject(token) {
  try {
    const claims = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')
    const id = JSON.parse(atob(claims)).sub
    return uuidPattern.test(id) ? id : null
  } catch {
    return null
  }
}

async function readBody(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > maxBytes)
    throw new Error('Invalid body size')
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let body = ''
  let bytes = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return body + decoder.decode()
    bytes += value.byteLength
    if (bytes > maxBytes) {
      await reader.cancel()
      throw new Error('Invalid body size')
    }
    body += decoder.decode(value, { stream: true })
  }
}

function finish(response, timing, outcome) {
  if (!timing) return response
  const { traceId, expose, ...stages } = timing
  console.info(
    JSON.stringify({
      event: 'live_answer_timing',
      traceId,
      ...stages,
      status: response.status,
      outcome,
    }),
  )
  if (expose) {
    response.headers.set('X-QuizHub-Trace', traceId)
    for (const [stage, value] of Object.entries(stages)) {
      if (value !== null)
        response.headers.set(`X-QuizHub-${stage}`, String(value))
    }
  }
  return response
}

export async function onRequestPost({ request, env }) {
  let timing
  if (env.QUIZHUB_LIVE_ANSWER_TIMING === '1') {
    const workerEnteredAt = Date.now()
    const trace = request.headers.get('X-QuizHub-Trace') ?? ''
    const expose = uuidPattern.test(trace)
    timing = {
      traceId: expose ? trace : crypto.randomUUID(),
      expose,
      workerEnteredAt,
      bodyReceivedAt: null,
      receiptSignedAt: null,
      upstreamStartedAt: null,
      upstreamCompletedAt: null,
      dbStatementAt: null,
      dbFinishedAt: null,
    }
  }
  if (!env.QUIZHUB_LIVE_ANSWER_RELAY)
    return finish(
      failure(503, 'LIVE_RECEIPT_UNAVAILABLE'),
      timing,
      'unavailable',
    )
  const authorization = request.headers.get('Authorization') ?? ''
  const subject = authorization.startsWith('Bearer ')
    ? readSubject(authorization.slice(7))
    : null
  if (!subject)
    return finish(failure(401, 'AUTH_REQUIRED'), timing, 'missing_auth')

  let body
  try {
    body = await readBody(request)
  } catch {
    return finish(failure(400, 'VALIDATION_ERROR'), timing, 'invalid_body')
  }
  // Record receipt after the whole answer arrives, before any upstream work.
  const received = Date.now()
  if (timing) timing.bodyReceivedAt = received
  try {
    const { url, key, secret } = JSON.parse(env.QUIZHUB_LIVE_ANSWER_RELAY)
    const signer = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    )
    const signature = await crypto.subtle.sign(
      'HMAC',
      signer,
      encoder.encode(`quizhub-live-v1\n${received}\n${subject}\n${body}`),
    )
    if (timing) timing.receiptSignedAt = Date.now()
    const hex = [...new Uint8Array(signature)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
    if (timing) timing.upstreamStartedAt = Date.now()
    const result = await fetch(
      `${url}/rest/v1/rpc/answer_live_question_with_receipt`,
      {
        method: 'POST',
        headers: {
          authorization,
          apikey: key,
          'Content-Type': 'application/json',
          ...(timing?.expose && { 'X-QuizHub-Trace': timing.traceId }),
        },
        body: JSON.stringify({
          p_body: body,
          p_received_ms: received,
          p_signature: hex,
        }),
      },
    )
    if (timing) {
      timing.upstreamCompletedAt = Date.now()
      for (const stage of ['dbStatementAt', 'dbFinishedAt']) {
        const value = result.headers.get(`X-QuizHub-${stage}`)
        if (/^\d{1,15}$/.test(value ?? '')) timing[stage] = Number(value)
      }
    }
    return finish(
      new Response(result.body, {
        status: result.status,
        headers: { ...responseHeaders, 'Content-Type': 'application/json' },
      }),
      timing,
      'upstream_response',
    )
  } catch {
    return finish(
      failure(502, 'LIVE_RECEIPT_UNAVAILABLE'),
      timing,
      timing?.upstreamStartedAt ? 'upstream_error' : 'signing_error',
    )
  }
}
