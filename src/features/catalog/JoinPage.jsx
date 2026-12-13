import { useState } from 'react'
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/authContext'
import { env } from '../../lib/env'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/feedback/States'
export default function JoinPage() {
  const { code: initialCode } = useParams(),
    location = useLocation(),
    navigate = useNavigate(),
    auth = useAuth(),
    client = useQueryClient()
  const [code, setCode] = useState(initialCode || ''),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  async function redeem(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const result = await rpc('redeem_quiz_code', { p_code: code.trim() })
      if (!result.ok) {
        setMessage(errorMessage({ message: result.error }))
        return
      }
      await client.invalidateQueries({ queryKey: ['quiz-detail'] })
      setCode('')
      navigate(`/quiz/${result.quiz_id}`, { replace: true })
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  if (auth.loading) return <Skeleton />
  return (
    <section className="page-width page-section auth-page">
      <p className="eyebrow">HỌC CÙNG NHAU</p>
      <h1>Tham gia bằng mã đề</h1>
      <p>
        Nhận quyền xem đề đã được chia sẻ. Thao tác này không tự bắt đầu lượt
        thi.
      </p>
      {!env.configured ? (
        <p role="status">Kết nối dữ liệu chưa sẵn sàng.</p>
      ) : !auth.session ? (
        <Link
          className="button"
          to={`/login?returnTo=${encodeURIComponent(location.pathname)}`}
        >
          Đăng nhập để nhận quyền
        </Link>
      ) : auth.profile?.status !== 'active' ? (
        <p role="alert">
          Tài khoản không thể nhận quyền mới. Vui lòng kiểm tra trạng thái hồ
          sơ.
        </p>
      ) : (
        <form className="form-panel" onSubmit={redeem}>
          <label>
            Mã đề
            <input
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              maxLength={100}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </label>
          <Button disabled={busy}>
            {busy ? 'Đang kiểm tra…' : 'Nhận quyền xem đề'}
          </Button>
        </form>
      )}
      <p role="status">{message}</p>
    </section>
  )
}
