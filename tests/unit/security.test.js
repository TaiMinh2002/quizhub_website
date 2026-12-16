import { it, expect } from 'vitest'
import {
  securityHeaders,
  cloudflareHeaders,
} from '../../scripts/security-headers.mjs'
import { readEnv } from '../../src/lib/env'
it('rejects secret and service-role keys before constructing the browser client', () => {
  for (const key of [
    'sb_secret_example',
    `header.${btoa(JSON.stringify({ role: 'service_role' }))}.signature`,
  ])
    expect(
      readEnv({
        VITE_SUPABASE_URL: 'https://example.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: key,
      }).configured,
    ).toBe(false)
  expect(
    readEnv({
      VITE_SUPABASE_URL: 'https://u:password@example.com',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'public',
    }).configured,
  ).toBe(false)
})
it('generates exact-origin CSP without eval or unsafe remote scripts', () => {
  const h = securityHeaders('https://project.supabase.co')
  expect(h['Content-Security-Policy']).toContain(
    "connect-src 'self' https://project.supabase.co wss://project.supabase.co;",
  )
  expect(h['Content-Security-Policy']).toContain("script-src 'self';")
  expect(h['Content-Security-Policy']).not.toContain('unsafe-eval')
  expect(h['Content-Security-Policy']).toContain("worker-src 'self' blob:")
  expect(cloudflareHeaders(h)).toContain('X-Frame-Options: DENY')
  expect(securityHeaders()['Content-Security-Policy']).toContain(
    "connect-src 'self';",
  )
  expect(() => securityHeaders('javascript:alert(1)')).toThrow()
})
