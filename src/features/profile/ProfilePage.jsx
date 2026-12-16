import {
  CircleCheck,
  KeyRound,
  Monitor,
  Moon,
  Palette,
  Save,
  Sun,
  Trophy,
  UserRound,
} from 'lucide-react'
import { StudyHeader, LearnerIdentity } from '../../components/layout/StudyUI'
import { useThemeStore } from '../../stores/themeStore'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import { PasswordForm } from '../auth/PasswordForm'
export default function ProfilePage() {
  const { theme, setTheme } = useThemeStore()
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
      <StudyHeader
        art="profile"
        title="Hồ sơ của bạn"
        description="Quản lý tên hiển thị, quyền riêng tư và giao diện học tập."
      />
      <div className="profile-grid">
        <form className="study-panel profile-form" onSubmit={save}>
          <h2>
            <UserRound />
            Thông tin cá nhân
          </h2>
          <div className="profile-info">
            <LearnerIdentity profile={auth.profile} />
            {auth.profile.status === 'active' && (
              <span className="study-tag" data-tone="green">
                <CircleCheck size={14} />
                Đang hoạt động
              </span>
            )}
          </div>
          <label>
            Tên hiển thị
            <input
              required
              minLength={2}
              maxLength={50}
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setMessage('')
              }}
            />
          </label>
          <label className="profile-sharing">
            <span className="study-icon" data-tone="orange">
              <Trophy size={20} />
            </span>
            <span>
              Hiện trên bảng xếp hạng
              <small>
                Cho phép hiện tên của bạn khi đề thi có bảng xếp hạng.
              </small>
            </span>
            <input
              type="checkbox"
              checked={optIn}
              onChange={(event) => {
                setOptIn(event.target.checked)
                setMessage('')
              }}
            />
          </label>
          <div className="study-actions">
            <Button disabled={busy}>
              <Save size={17} />
              {busy ? 'Đang lưu…' : 'Lưu hồ sơ'}
            </Button>
            <p role="status">{message}</p>
          </div>
        </form>
        <section className="study-panel">
          <h2>
            <Palette />
            Giao diện học tập
          </h2>
          <p>Áp dụng ngay trên thiết bị này.</p>
          <div className="theme-options">
            {[
              [Sun, 'Sáng', 'light'],
              [Moon, 'Tối', 'dark'],
              [Monitor, 'Theo thiết bị', 'system'],
            ].map(([Icon, title, value]) => (
              <label key={value}>
                <Icon size={19} />
                {title}
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={theme === value}
                  onChange={() => setTheme(value)}
                />
              </label>
            ))}
          </div>
        </section>
        <section className="study-panel">
          <h2>
            <KeyRound />
            Đổi mật khẩu
          </h2>
          <PasswordForm key={auth.profile.id} userId={auth.profile.id} />
        </section>
      </div>
    </section>
  )
}
