import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { safeReturnTo } from './redirect'
import { Skeleton } from '../../components/feedback/States'
import { PasswordForm } from './PasswordForm'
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
  const [failed, setFailed] = useState(null)
  const [recovery, setRecovery] = useState(null)
  const [passwordSaved, setPasswordSaved] = useState(false)
  useEffect(() => {
    let alive = true
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const destination = safeReturnTo(params.get('returnTo'))
    const recoveryRequested = params.get('flow') === 'recovery'
    const recoveryPath = `/auth/callback?flow=recovery&returnTo=${encodeURIComponent(destination)}`
    async function complete() {
      try {
        if (!supabase || !code || params.has('error'))
          throw new Error('AUTH_CALLBACK_FAILED')
        const { data, error } = await exchange(code)
        if (error) throw error
        if (!alive) return
        // Only the SDK's verified PKCE flow can enter the password reset form.
        if (data.redirectType === 'recovery' && data.session?.user.id) {
          window.history.replaceState(window.history.state, '', recoveryPath)
          setRecovery({ userId: data.session.user.id, destination })
          return
        }
        if (recoveryRequested) throw new Error('AUTH_CALLBACK_FAILED')
        navigate(destination, { replace: true })
      } catch {
        if (alive) {
          window.history.replaceState(
            window.history.state,
            '',
            recoveryRequested ? recoveryPath : '/auth/callback',
          )
          setFailed({ recoveryRequested, destination })
        }
      }
    }
    void complete()
    return () => {
      alive = false
    }
  }, [navigate])
  if (recovery)
    return (
      <section className="page-width page-section auth-page">
        <h1>Đặt lại mật khẩu</h1>
        {passwordSaved ? (
          <>
            <p role="status">Đã cập nhật mật khẩu.</p>
            <Link to={recovery.destination} replace>
              Tiếp tục
            </Link>
          </>
        ) : (
          <PasswordForm
            userId={recovery.userId}
            recovery
            onSuccess={() => setPasswordSaved(true)}
          />
        )}
      </section>
    )
  if (failed?.recoveryRequested)
    return (
      <section className="page-width page-section auth-page" role="alert">
        <h1>Không mở được liên kết đặt lại mật khẩu</h1>
        <p>
          Hãy yêu cầu liên kết mới và mở bằng cùng trình duyệt đã gửi yêu cầu.
        </p>
        <Link
          to={`/forgot-password?returnTo=${encodeURIComponent(failed.destination)}`}
          replace
        >
          Yêu cầu liên kết mới
        </Link>
      </section>
    )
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
