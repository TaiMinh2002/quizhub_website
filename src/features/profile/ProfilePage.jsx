import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
export default function ProfilePage() {
  const auth = useAuth()
  const client = useQueryClient()
  const [name, setName] = useState(auth.profile.display_name)
  const [optIn, setOptIn] = useState(auth.profile.leaderboard_opt_in)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      await rpc('update_my_profile', {
        p_display_name: name.trim(),
        p_leaderboard_opt_in: optIn,
      })
      await auth.refreshProfile()
      await client.invalidateQueries({ queryKey: ['community'] })
      setMessage('Đã lưu hồ sơ.')
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section>
      <h1>Hồ sơ của bạn</h1>
      <form className="form-panel" onSubmit={save}>
        <label>
          Tên hiển thị
          <input
            required
            minLength={2}
            maxLength={50}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <p>
          Vai trò: {auth.profile.role} · Trạng thái: {auth.profile.status}
        </p>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={optIn}
            onChange={(event) => setOptIn(event.target.checked)}
          />
          Cho phép tên hiển thị xuất hiện trên bảng xếp hạng khi chức năng này
          được mở.
        </label>
        <Button disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu hồ sơ'}</Button>
        <p role="status">{message}</p>
      </form>
    </section>
  )
}
