import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Buffer } from 'node:buffer'
const root = resolve(process.argv[2] || 'dist')
const manifest = JSON.parse(
  await readFile(resolve(root, '.vite/manifest.json'), 'utf8'),
)
const entry = Object.values(manifest).find((m) => m.isEntry)
if (!entry) throw new Error('Build manifest has no entry.')
const initial = new Set()
function visit(m) {
  if (!m || initial.has(m.file)) return
  initial.add(m.file)
  for (const name of m.imports || []) visit(manifest[name])
}
visit(entry)
if (
  [...initial].some((n) =>
    /workbook|MathBlock|CodeBlock|CartesianChart|ScoreChart/.test(n),
  )
)
  throw new Error('Heavy optional code loaded in the initial dependency graph.')
let scanned = 0
for (const file of await readdir(resolve(root, 'assets'))) {
  if (!file.endsWith('.js')) continue
  const body = await readFile(resolve(root, 'assets', file), 'utf8')
  scanned++
  if (/sb_secret_[a-zA-Z0-9_-]{8,}/.test(body))
    throw new Error(`Secret credential found in ${file}.`)
  for (const match of body.matchAll(
    /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
  )) {
    let payload
    try {
      payload = JSON.parse(
        Buffer.from(match[0].split('.')[1], 'base64url').toString('utf8'),
      )
    } catch {
      continue
    }
    if (payload.role === 'service_role')
      throw new Error(`Service-role credential found in ${file}.`)
  }
}
const headers = await readFile(resolve(root, '_headers'), 'utf8')
if (!headers.includes("script-src 'self'") || headers.includes('unsafe-eval'))
  throw new Error('Unexpected CSP in build.')
console.log(
  `Build checked: ${scanned} JS files; ${initial.size} initial chunks; optional renderers/charts/Excel remain lazy; no matching secret credentials.`,
)
