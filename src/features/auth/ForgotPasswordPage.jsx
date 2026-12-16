import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { env } from '../../lib/env'
import { errorMessage } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import { safeReturnTo } from './redirect'

const privateAccountErrors = [
  'user_not_found',
  'user_banned',
  'user_sso_managed',
  'email_not_confirmed',
]

export default function ForgotPasswordPage() {
  const [params] = useSearchParams()
  const returnTo = safeReturnTo(params.get('returnTo'))
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function send(event) {
    event.preventDefault()
    if (busy || !supabase) return
    const email = event.currentTarget.elements.email.value.trim()
    const callback = new URL('/auth/callback', window.location.origin)
    callback.searchParams.set('flow', 'recovery')
    callback.searchParams.set('returnTo', returnTo)
    setBusy(true)
    setError('')
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: callback.href,
      })
      if (error && !privateAccountErrors.includes(error.code)) throw error
      setSent(true)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page-width page-section auth-page">
      <h1>Quên mật khẩu</h1>
      {sent ? (
        <p role="status">
          Nếu email thuộc một tài khoản đủ điều kiện, bạn sẽ nhận được liên kết
          đặt lại mật khẩu. Kiểm tra hộp thư và thư rác, rồi mở liên kết bằng
          cùng trình duyệt đã gửi yêu cầu.
        </p>
      ) : (
        <>
          <p>Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu.</p>
          {!env.configured && (
            <p role="status">Kết nối dữ liệu chưa sẵn sàng.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <form className="form-panel" onSubmit={send} aria-busy={busy}>
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                disabled={busy}
              />
            </label>
            <Button type="submit" disabled={!env.configured || busy}>
              {busy ? 'Đang gửi…' : 'Gửi liên kết đặt lại mật khẩu'}
            </Button>
          </form>
        </>
      )}
      <Link to={`/login?returnTo=${encodeURIComponent(returnTo)}`}>
        Đến trang đăng nhập
      </Link>
    </section>
  )
}
