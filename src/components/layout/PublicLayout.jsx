import { Link, NavLink, Outlet } from 'react-router-dom'
import { BookOpen, ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../features/auth/authContext'
import { errorMessage } from '../../lib/errors'
import { useThemeStore } from '../../stores/themeStore'
export function PublicLayout() {
  const { theme, setTheme } = useThemeStore()
  const auth = useAuth()
  const [signOutError, setSignOutError] = useState('')
  async function logout() {
    try {
      await auth.signOut()
      setSignOutError('')
    } catch (error) {
      setSignOutError(errorMessage(error))
    }
  }
  return (
    <>
      <a className="skip-link" href="#main">
        Đến nội dung chính
      </a>
      <header className="header">
        <Link className="brand" to="/">
          <BookOpen aria-hidden="true" size={25} />
          QuizHub<span className="badge">BETA</span>
        </Link>
        <nav aria-label="Điều hướng chính">
          <NavLink to="/explore">Khám phá</NavLink>
          <NavLink to="/join">Nhập mã</NavLink>
          <NavLink to="/dashboard">Góc học tập</NavLink>
        </nav>
        <div className="header-actions">
          <label className="theme-label">
            <span className="sr-only">Giao diện</span>
            <select
              aria-label="Giao diện"
              value={theme}
              onChange={(event) => setTheme(event.target.value)}
            >
              <option value="system">Theo thiết bị</option>
              <option value="light">Sáng</option>
              <option value="dark">Tối</option>
            </select>
          </label>
          {auth.session ? (
            <>
              <Link to="/profile">Hồ sơ</Link>
              <button className="logout-link" onClick={logout}>
                Đăng xuất
              </button>
            </>
          ) : (
            <Link className="login-link" to="/login">
              Đăng nhập <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      </header>
      {signOutError && (
        <p role="alert" className="page-width">
          {signOutError}
        </p>
      )}
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer>
        <Link className="brand" to="/">
          QuizHub
        </Link>
        <p>Học theo cách của bạn. Tiến bộ mỗi ngày.</p>
        <span>Nền tảng đang được xây dựng.</span>
      </footer>
    </>
  )
}
