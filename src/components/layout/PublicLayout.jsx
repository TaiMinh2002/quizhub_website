import {
  useLanguage,
  useTranslation,
} from '../../features/language/useLanguage'
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router-dom'
import { Menu, Moon, Search, Sun, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NotificationBell } from '../../features/notifications/NotificationBell'
import { useAuth } from '../../features/auth/authContext'
import { errorMessage } from '../../lib/errors'
import { useThemeStore } from '../../stores/themeStore'

function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/favicon.svg" width="42" height="42" alt="" />
      <span>
        Quiz<b>Hub</b>
      </span>
    </Link>
  )
}

function SearchDialog({ onOpen }) {
  const t = useTranslation()
  const dialog = useRef(null)
  const navigate = useNavigate()
  const input = useRef(null)
  function submit(event) {
    event.preventDefault()
    const term = event.currentTarget.elements.q.value.trim()
    dialog.current.close()
    navigate(term ? '/explore?q=' + encodeURIComponent(term) : '/explore')
  }
  return (
    <>
      <button
        className="icon-button"
        aria-label={t('Tìm kiếm đề thi')}
        onClick={() => {
          onOpen()
          dialog.current.showModal()
          input.current.focus()
        }}
      >
        <Search size={21} />
      </button>
      <dialog
        ref={dialog}
        className="confirm-dialog site-search"
        aria-label={t('Tìm kiếm đề thi')}
      >
        <form role="search" onSubmit={submit}>
          <label htmlFor="site-query">{t('Tìm kiếm đề thi')}</label>
          <button
            type="button"
            className="icon-button"
            aria-label={t('Đóng')}
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
          <input
            id="site-query"
            type="search"
            name="q"
            maxLength={100}
            placeholder={t('Tên hoặc mô tả đề thi')}
            ref={input}
          />
          <button className="button">{t('Tìm')}</button>
        </form>
      </dialog>
    </>
  )
}

export function PublicLayout() {
  const t = useTranslation()
  const { language, setLanguage } = useLanguage()
  const { theme, setTheme } = useThemeStore()
  const auth = useAuth()
  const { pathname, search } = useLocation()
  const navigationType = useNavigationType()
  const showAccountLinks = ![
    '/login',
    '/register',
    '/forgot-password',
  ].includes(pathname)
  useEffect(() => {
    if (navigationType === 'PUSH') window.scrollTo(0, 0)
  }, [pathname, search, navigationType])
  const [menuOpen, setMenuOpen] = useState(false)
  const menuToggle = useRef(null)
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
        {t('Đến nội dung chính')}
      </a>
      <header
        className="header"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) {
            setMenuOpen(false)
            menuToggle.current.focus()
          }
        }}
        onClick={(event) => {
          if (event.target.closest('a')) setMenuOpen(false)
        }}
      >
        <div className="page-width header-bar">
          <Brand />
          <button
            ref={menuToggle}
            className="icon-button nav-toggle"
            aria-label={t('Menu chính')}
            aria-controls="site-navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
          <nav
            aria-label={t('Điều hướng chính')}
            id="site-navigation"
            className={menuOpen ? 'is-open' : ''}
          >
            <NavLink to="/">{t('Trang chủ')}</NavLink>
            <NavLink to="/explore">{t('Khám phá')}</NavLink>
            <NavLink to="/join">{t('Nhập mã')}</NavLink>
            <NavLink className="study-link" to="/dashboard">
              {t('Góc học tập')}
            </NavLink>
            {auth.session && (
              <Link className="mobile-profile" to="/profile">
                {t('Hồ sơ')}
              </Link>
            )}
            {!auth.session && showAccountLinks && (
              <Link className="mobile-registration" to="/register">
                {t('Đăng ký')}
              </Link>
            )}
          </nav>
          <div className="header-actions">
            {auth.profile?.status === 'active' && (
              <NotificationBell profile={auth.profile} />
            )}
            <SearchDialog onOpen={() => setMenuOpen(false)} />
            <label className="icon-button theme-label" title={t('Giao diện')}>
              <Sun className="light-icon" size={22} aria-hidden="true" />
              <Moon className="dark-icon" size={21} aria-hidden="true" />
              <select
                aria-label={t('Giao diện')}
                value={theme}
                onChange={(event) => setTheme(event.target.value)}
              >
                <option value="system">{t('Theo thiết bị')}</option>
                <option value="light">{t('Sáng')}</option>
                <option value="dark">{t('Tối')}</option>
              </select>
            </label>
            {auth.session ? (
              <>
                <Link className="account-link" to="/profile">
                  {t('Hồ sơ')}
                </Link>
                <button
                  className="button button-secondary logout-link"
                  onClick={logout}
                >
                  {t('Đăng xuất')}
                </button>
              </>
            ) : (
              showAccountLinks && (
                <>
                  <Link className="account-link" to="/login">
                    {t('Đăng nhập')}
                  </Link>
                  <Link className="button registration" to="/register">
                    {t('Đăng ký')}
                  </Link>
                </>
              )
            )}
          </div>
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
        <div className="page-width">
          <Brand />
          <p>{t('Học theo cách của bạn. Tiến bộ mỗi ngày.')}</p>
          <label>
            {language === 'en' ? 'Navigation language' : 'Ngôn ngữ điều hướng'}
            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      </footer>
    </>
  )
}
