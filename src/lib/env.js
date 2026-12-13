import { isSecretKey } from './publicConfig'
export function readEnv(env) {
  const url = env.VITE_SUPABASE_URL?.trim()
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (isSecretKey(key))
    return {
      configured: false,
      message:
        'Chỉ dùng publishable/anon key; không đưa secret hoặc service-role key vào frontend.',
    }
  if (!url || !key)
    return {
      configured: false,
      message:
        'Chưa cấu hình kết nối dữ liệu. Vui lòng bổ sung cấu hình Supabase.',
    }
  try {
    const parsed = new URL(url)
    if (
      !['https:', 'http:'].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password
    )
      throw new Error()
    return { configured: true, url, key }
  } catch {
    return { configured: false, message: 'Địa chỉ Supabase không hợp lệ.' }
  }
}
// Read only the two public fields so unrelated VITE values are never spread into this bundle.
export const env = readEnv({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
})
