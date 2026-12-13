import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from './authContext'
import { safeReturnTo } from './redirect'
import { env } from '../../lib/env'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/feedback/States'
export default function LoginPage() {
  const auth = useAuth()
  const [params] = useSearchParams()
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const returnTo = safeReturnTo(params.get('returnTo'))
  if (auth.loading) return <Skeleton />
  if (auth.session) return <Navigate replace to={returnTo} />
  async function login(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await auth.signIn(email, password)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setPassword('')
      setBusy(false)
    }
  }
  return (
    <section className="page-width page-section auth-page">
      <p className="eyebrow">CHÀO MỪNG BẠN</p>
      <h1>Góc học tập của riêng bạn.</h1>
      <p>Đăng nhập bằng email và mật khẩu để tiếp tục học tập.</p>
      {!env.configured && (
        <p role="status">
          Đăng nhập chưa sẵn sàng. Kết nối dữ liệu đang được thiết lập.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <form className="form-panel" onSubmit={login} aria-busy={busy}>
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
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={busy}
          />
        </label>
        <Button type="submit" disabled={!env.configured || busy}>
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập bằng email'}
        </Button>
      </form>
      <p className="development-note">
        Email không hiển thị trong danh mục công khai. Nếu quên mật khẩu, hãy
        liên hệ quản trị viên.
      </p>
      <p>
        Chưa có tài khoản?{' '}
        <Link to={`/register?returnTo=${encodeURIComponent(returnTo)}`}>
          Đăng ký
        </Link>
      </p>
      <Link to="/">Quay về trang chủ</Link>
    </section>
  )
}
