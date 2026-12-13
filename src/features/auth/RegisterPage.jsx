import { useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from './authContext'
import { safeReturnTo } from './redirect'
import { env } from '../../lib/env'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/feedback/States'

export default function RegisterPage() {
  const auth = useAuth()
  const [params] = useSearchParams()
  const returnTo = safeReturnTo(params.get('returnTo'))
  const loginUrl = `/login?returnTo=${encodeURIComponent(returnTo)}`
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const pending = useRef(false)
  if (auth.loading) return <Skeleton />
  if (auth.session) return <Navigate replace to={returnTo} />
  async function register(event) {
    event.preventDefault()
    if (pending.current) return
    if (displayName.trim().length < 2 || displayName.trim().length > 50) {
      setError('Tên hiển thị cần từ 2 đến 50 ký tự.')
      return
    }
    if (password.length < 8) {
      setError('Mật khẩu cần ít nhất 8 ký tự.')
      return
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận chưa khớp.')
      return
    }
    pending.current = true
    setBusy(true)
    setError('')
    try {
      await auth.signUp(displayName, email, password, returnTo)
      // A session is handled by AuthProvider. Without one, do not grant access
      // or infer that an existing email address has just been registered.
      setSubmitted(true)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setPassword('')
      setConfirmPassword('')
      pending.current = false
      setBusy(false)
    }
  }
  return (
    <section className="page-width page-section auth-page">
      <p className="eyebrow">BẮT ĐẦU HỌC TẬP</p>
      <h1>Tạo tài khoản QuizHub</h1>
      {submitted ? (
        <>
          <p role="status">
            Yêu cầu đăng ký đã được xử lý. Nếu cần xác nhận email, hãy kiểm tra
            hộp thư và thư rác, rồi mở liên kết trên trình duyệt này để tiếp
            tục. Nếu bạn đã có tài khoản, hãy đăng nhập.
          </p>
          <Link to={loginUrl}>Đến trang đăng nhập</Link>
        </>
      ) : (
        <>
          <p>
            Đăng ký bằng email và mật khẩu để tạo đề, làm bài và lưu kết quả.
          </p>
          {!env.configured && (
            <p role="status">
              Đăng ký chưa sẵn sàng. Kết nối dữ liệu đang được thiết lập.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <form className="form-panel" onSubmit={register} aria-busy={busy}>
            <label>
              Tên hiển thị
              <input
                name="displayName"
                autoComplete="nickname"
                required
                minLength={2}
                maxLength={50}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                disabled={busy}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                name="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={busy}
              />
            </label>
            <label>
              Mật khẩu
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={busy}
              />
            </label>
            <p>
              Dùng ít nhất 8 ký tự. Hệ thống có thể yêu cầu mật khẩu mạnh hơn.
            </p>
            <label>
              Xác nhận mật khẩu
              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={busy}
              />
            </label>
            <Button type="submit" disabled={!env.configured || busy}>
              {busy ? 'Đang đăng ký…' : 'Tạo tài khoản'}
            </Button>
          </form>
          <p>
            Đã có tài khoản? <Link to={loginUrl}>Đăng nhập</Link>
          </p>
        </>
      )}
    </section>
  )
}
