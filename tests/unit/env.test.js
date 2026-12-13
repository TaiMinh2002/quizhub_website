import { describe, it, expect } from 'vitest'
import { readEnv } from '../../src/lib/env'
describe('Supabase configuration', () => {
  it('does not create a connection without both public values', () => {
    expect(readEnv({}).configured).toBe(false)
    expect(
      readEnv({ VITE_SUPABASE_URL: 'https://example.supabase.co' }).configured,
    ).toBe(false)
  })
  it('rejects malformed or executable URLs', () => {
    for (const url of ['invalid', 'javascript:alert(1)'])
      expect(
        readEnv({
          VITE_SUPABASE_URL: url,
          VITE_SUPABASE_PUBLISHABLE_KEY: 'public-key',
        }).configured,
      ).toBe(false)
  })
})
