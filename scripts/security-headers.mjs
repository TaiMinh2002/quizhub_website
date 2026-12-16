export function securityHeaders(url) {
  let origin = ''
  let socketOrigin = ''
  if (url) {
    const value = new URL(url)
    if (
      !['https:', 'http:'].includes(value.protocol) ||
      value.username ||
      value.password
    )
      throw new Error('Invalid public Supabase URL.')
    origin = value.origin
    socketOrigin =
      (value.protocol === 'https:' ? 'wss://' : 'ws://') + value.host
  }
  return {
    'Content-Security-Policy': `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:${origin ? ` ${origin}` : ''}; font-src 'self' data:; connect-src 'self'${origin ? ` ${origin} ${socketOrigin}` : ''}; media-src 'self' blob:${origin ? ` ${origin}` : ''}; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
  }
}
export const cloudflareHeaders = (headers) =>
  `/*\n${Object.entries(headers)
    .map(([key, value]) => `  ${key}: ${value}`)
    .join('\n')}\n`
