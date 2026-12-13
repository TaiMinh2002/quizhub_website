// Shared by browser validation and build configuration. Never print key material.
export function isSecretKey(key = '') {
  if (key.startsWith('sb_secret_')) return true
  try {
    const payload = key.split('.')[1]
    return (
      JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))).role ===
      'service_role'
    )
  } catch {
    return false
  }
}
