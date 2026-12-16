import { useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { errorMessage } from '../../lib/errors'
import { supabase } from '../../lib/supabase'

async function requireSession(userId) {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  if (!userId || data.session?.user.id !== userId)
    throw new Error('AUTH_REQUIRED')
}

export function PasswordForm({ userId, recovery = false, onSuccess }) {
  const pending = useRef(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [needsCode, setNeedsCode] = useState(false)

  async function save(event) {
    event.preventDefault()
    if (pending.current) return
    const form = event.currentTarget
    const fields = form.elements
    const password = fields.newPassword.value
    setNotice('')
    if (password !== fields.confirmPassword.value) {
      setError('Mật khẩu xác nhận chưa khớp.')
      fields.confirmPassword.focus()
      return
    }
    const attributes = { password }
    if (!recovery) attributes.current_password = fields.currentPassword.value
    if (needsCode) attributes.nonce = fields.nonce.value.trim()

    pending.current = true
    setBusy('save')
    setError('')
    try {
      await requireSession(userId)
      const { error } = await supabase.auth.updateUser(attributes)
      if (error) throw error
      setNeedsCode(false)
      setNotice('Đã cập nhật mật khẩu.')
      onSuccess?.()
    } catch (error) {
      if (
        ['reauthentication_needed', 'reauth_nonce_missing'].includes(error.code)
      )
        setNeedsCode(true)
      setError(
        !recovery && error.code === 'invalid_credentials'
          ? 'Mật khẩu hiện tại không đúng.'
          : errorMessage(error),
      )
    } finally {
      form.reset()
      pending.current = false
      setBusy('')
    }
  }

  async function sendCode() {
    if (pending.current) return
    pending.current = true
    setBusy('code')
    setError('')
    setNotice('')
    try {
      await requireSession(userId)
      const { error } = await supabase.auth.reauthenticate()
      if (error) throw error
      setNotice('Đã yêu cầu gửi mã xác minh. Hãy kiểm tra email của bạn.')
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      pending.current = false
      setBusy('')
    }
  }

  return (
    <form className="form-panel" onSubmit={save} aria-busy={Boolean(busy)}>
      {!recovery && (
        <label>
          Mật khẩu hiện tại
          <input
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            disabled={Boolean(busy)}
          />
        </label>
      )}
      <label>
        Mật khẩu mới
        <input
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          disabled={Boolean(busy)}
        />
      </label>
      <label>
        Xác nhận mật khẩu mới
        <input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          disabled={Boolean(busy)}
        />
      </label>
      {needsCode && (
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={Boolean(busy)}
            onClick={sendCode}
          >
            {busy === 'code' ? 'Đang gửi…' : 'Gửi mã xác minh'}
          </Button>
          <label>
            Mã xác minh qua email
            <input
              name="nonce"
              autoComplete="one-time-code"
              inputMode="numeric"
              required
              disabled={Boolean(busy)}
            />
          </label>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <Button type="submit" disabled={Boolean(busy)}>
        {busy === 'save' ? 'Đang lưu…' : 'Lưu mật khẩu mới'}
      </Button>
    </form>
  )
}
