export function safeReturnTo(value) {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\s%]/.test(value) ||
    [...value].some((character) => character.charCodeAt(0) < 32)
  )
    return '/dashboard'
  const path = value.split(/[?#]/)[0]
  if (
    ['/login', '/register', '/forgot-password', '/auth/callback'].includes(path)
  )
    return '/dashboard'
  return value
}
