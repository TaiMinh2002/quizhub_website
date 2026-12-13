const required = [
  'TEST_SUPABASE_URL',
  'TEST_SUPABASE_PUBLISHABLE_KEY',
  'TEST_SUPABASE_SERVICE_ROLE_KEY',
  'TEST_DATABASE_URL',
]

function localUrl(value, name, protocols) {
  let parsed
  try {
    parsed = new URL(value)
  } catch {
    throw new Error(`BLOCKED: ${name} must be a valid localhost URL.`)
  }
  if (
    !protocols.includes(parsed.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) ||
    parsed.search ||
    parsed.hash
  )
    throw new Error(
      `BLOCKED: ${name} requires a localhost URL with no query parameters or fragment.`,
    )
  return parsed
}

// Validate before constructing any HTTP/PG client. In pg, ?host= overrides
// the authority hostname; checking URL.hostname alone does not prevent remote writes.
export function readLocalTestConfig(env = process.env) {
  const missing = required.filter((name) => !env[name]?.trim())
  if (missing.length)
    throw new Error(
      `BLOCKED: missing ${missing.join(', ')}. See docs/TEST_PLAN.md.`,
    )
  const api = localUrl(env.TEST_SUPABASE_URL, required[0], ['http:', 'https:'])
  if (api.username || api.password || api.pathname !== '/')
    throw new Error(
      'BLOCKED: TEST_SUPABASE_URL must be a localhost origin without credentials.',
    )
  const db = localUrl(env.TEST_DATABASE_URL, required[3], [
    'postgres:',
    'postgresql:',
  ])
  if (!db.username || db.pathname.length < 2)
    throw new Error(
      'BLOCKED: TEST_DATABASE_URL requires an explicit user and database.',
    )
  return {
    url: env.TEST_SUPABASE_URL,
    key: env.TEST_SUPABASE_PUBLISHABLE_KEY,
    serviceKey: env.TEST_SUPABASE_SERVICE_ROLE_KEY,
    dbUrl: env.TEST_DATABASE_URL,
  }
}
