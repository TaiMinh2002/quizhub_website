import { loadEnv } from 'vite'
import process from 'node:process'

// Read-only checks: no login, user creation, migration or privileged key.
const fileEnv = loadEnv('development', process.cwd(), 'VITE_')
const url = (process.env.VITE_SUPABASE_URL ?? fileEnv.VITE_SUPABASE_URL)?.trim()
const key = (
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  fileEnv.VITE_SUPABASE_PUBLISHABLE_KEY
)?.trim()
try {
  if (!url || !key)
    throw new Error('Missing Project URL / publishable key in .env.local.')
  const origin = new URL(url)
  if (
    origin.protocol !== 'https:' ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    origin.pathname !== '/' ||
    ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
  )
    throw new Error(
      'Use a hosted HTTPS Project URL without path, credentials or query.',
    )
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))
    throw new Error(
      'Use the hosted publishable key (sb_publishable_...), never a secret key.',
    )
  async function read(path) {
    let response
    try {
      response = await fetch(new URL(path, origin), {
        headers: { apikey: key },
        signal: AbortSignal.timeout(15000),
        redirect: 'error',
      })
    } catch {
      throw new Error(
        'Unable to reach hosted Supabase. Check URL/network/project status.',
      )
    }
    if (!response.ok)
      throw new Error(
        `Hosted API returned HTTP ${response.status}; check project key/schema/grants.`,
      )
    try {
      return await response.json()
    } catch {
      throw new Error('Hosted API returned an invalid JSON response.')
    }
  }
  const settings = await read('/auth/v1/settings')
  if (!settings.external?.email)
    throw new Error('Email provider is not enabled on the hosted project.')
  if (settings.disable_signup)
    throw new Error(
      'Public signup is disabled; enable new user signup in hosted Auth settings.',
    )
  console.log(
    'Hosted Auth reachable; Email provider and public signup enabled.',
  )
  console.log(
    settings.mailer_autoconfirm
      ? 'Email confirmation is disabled by hosted policy.'
      : 'Email confirmation is required; verify redirect allowlist and email delivery.',
  )
  const categories = await read('/rest/v1/categories?select=id&limit=1')
  if (!Array.isArray(categories) || !categories.length)
    throw new Error(
      'Taxonomy is empty; apply the QuizHub schema and seed on the approved project.',
    )
  console.log(
    'Taxonomy reachable with publishable key. Password login, profile/RLS/RPC and ownership still require smoke testing.',
  )
} catch (error) {
  // Only our fixed diagnostics are printed; no response bodies, URLs or credentials.
  console.error(`BLOCKED: ${error.message}`)
  process.exitCode = 1
}
