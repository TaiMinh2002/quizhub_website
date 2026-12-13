import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { safeReturnTo } from './redirect'
import { Skeleton } from '../../components/feedback/States'
// One promise per code prevents duplicate PKCE exchanges under StrictMode.
const exchanges = new Map()
function exchange(code) {
  if (!exchanges.has(code))
    exchanges.set(
      code,
      supabase.auth
        .exchangeCodeForSession(code)
        .finally(() => exchanges.delete(code)),
    )
  return exchanges.get(code)
}
export default function CallbackPage() {
  const navigate = useNavigate()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const destination = safeReturnTo(params.get('returnTo'))
    async function complete() {
      try {
        if (!supabase || !code || params.has('error'))
          throw new Error('OAUTH_FAILED')
        const { error } = await exchange(code)
        if (error) throw error
        if (alive) navigate(destination, { replace: true })
      } catch {
        if (alive) {
          window.history.replaceState(null, '', '/auth/callback')
          setFailed(true)
        }
      }
    }
    void complete()
    return () => {
      alive = false
    }
  }, [navigate])
  if (failed)
    return (
      <section className="page-width page-section" role="alert">
        <h1>Đăng nhập chưa hoàn tất</h1>
        <p>
          Phiên đăng nhập có thể đã hết hạn hoặc bị từ chối. Vui lòng thử lại.
        </p>
        <Link to="/login">Đăng nhập lại</Link>
      </section>
    )
  return <Skeleton />
}
