import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { rpc } from '../../lib/rpc'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { errorMessage } from '../../lib/errors'
export function ShareCode({ quizId }) {
  const [code, setCode] = useState(''),
    [expires, setExpires] = useState(''),
    [qr, setQr] = useState(''),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [message, setMessage] = useState('')
  const link = code
    ? new URL(`/join/quiz/${code}`, window.location.origin).href
    : ''
  useEffect(() => {
    let alive = true
    if (link)
      QRCode.toDataURL(link, { width: 220, margin: 2 })
        .then((data) => {
          if (alive) setQr(data)
        })
        .catch(() => {
          if (alive)
            setMessage('Không tạo được QR. Bạn vẫn có thể sao chép link.')
        })
    return () => {
      alive = false
    }
  }, [link])
  async function rotate() {
    if (busy) return
    setBusy(true)
    setMessage('')
    setCode('')
    setQr('')
    try {
      const generated = await rpc('rotate_quiz_code', {
        p_quiz_id: quizId,
        p_expires_at: expires ? new Date(expires).toISOString() : null,
      })
      setCode(generated)
      setConfirm(false)
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setMessage('Đã sao chép link.')
    } catch {
      setMessage(
        'Không truy cập được clipboard. Hãy chọn và sao chép link bên dưới.',
      )
    }
  }
  return (
    <section className="list-card">
      <h2>Chia sẻ bằng mã</h2>
      <p>
        Mã chỉ hiện sau lần tạo này; hãy sao chép trước khi rời trang. Tạo mã
        mới sẽ thu hồi mã và quyền cấp từ mã trước.
      </p>
      <label>
        Mã hết hạn lúc (giờ thiết bị, không bắt buộc)
        <input
          type="datetime-local"
          value={expires}
          onChange={(event) => setExpires(event.target.value)}
        />
      </label>
      <Button type="button" disabled={busy} onClick={() => setConfirm(true)}>
        Tạo / đổi mã chia sẻ
      </Button>
      {code && (
        <>
          <label>
            Mã mới
            <input readOnly value={code} />
          </label>
          <label>
            Link chia sẻ
            <input readOnly value={link} />
          </label>
          <Button type="button" variant="secondary" onClick={copy}>
            Sao chép link
          </Button>
          {qr && (
            <img
              className="qr-code"
              src={qr}
              alt="QR mở trang nhập mã đề"
              width={220}
              height={220}
            />
          )}
        </>
      )}
      <p role="status">{message}</p>
      <ConfirmDialog
        open={confirm}
        title="Tạo mã mới và thu hồi mã cũ?"
        onConfirm={rotate}
        onCancel={() => {
          if (!busy) setConfirm(false)
        }}
      >
        <p>
          Người nhận phải đăng nhập để nhận quyền. Link không tự bắt đầu lượt
          thi.
        </p>
      </ConfirmDialog>
    </section>
  )
}
