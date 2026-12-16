const maxBytes = 4096
const encoder = new TextEncoder()
const responseHeaders = { 'Cache-Control': 'no-store' }

function failure(status, message) {
  return Response.json({ message }, { status, headers: responseHeaders })
}

function readSubject(token) {
  try {
    const claims = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')
    const id = JSON.parse(atob(claims)).sub
    return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ? id : null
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

export async function onRequestPost({ request, env }) {
  if (!env.QUIZHUB_LIVE_ANSWER_RELAY)
    return failure(503, 'LIVE_RECEIPT_UNAVAILABLE')
  const authorization = request.headers.get('Authorization') ?? ''
  const subject = authorization.startsWith('Bearer ')
    ? readSubject(authorization.slice(7))
    : null
  if (!subject) return failure(401, 'AUTH_REQUIRED')

  let body
  try {
    body = await readBody(request)
  } catch {
    return failure(400, 'VALIDATION_ERROR')
  }
  // Record receipt after the whole answer arrives, before any upstream work.
  const received = Date.now()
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
  const hex = [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  try {
    const result = await fetch(
      `${url}/rest/v1/rpc/answer_live_question_with_receipt`,
      {
        method: 'POST',
        headers: {
          authorization,
          apikey: key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_body: body,
          p_received_ms: received,
          p_signature: hex,
        }),
      },
    )
    return new Response(result.body, {
      status: result.status,
      headers: { ...responseHeaders, 'Content-Type': 'application/json' },
    })
  } catch {
    return failure(502, 'LIVE_RECEIPT_UNAVAILABLE')
  }
}
