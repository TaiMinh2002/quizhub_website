import { useId, useState } from 'react'
import { useAuth } from '../../features/auth/authContext'
import { NavLink, Outlet } from 'react-router-dom'
export function WorkspaceLayout({ admin = false, moderation = false }) {
  const { profile } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  return (
    <div className="workspace">
      <aside>
        <h2>
          {admin ? 'Quản trị' : moderation ? 'Kiểm duyệt' : 'Góc học tập'}
        </h2>
        <button
          className="workspace-menu-toggle button button-secondary"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          Menu {admin ? 'quản trị' : moderation ? 'kiểm duyệt' : 'học tập'}
        </button>
        <nav
          aria-label="Điều hướng không gian làm việc"
          id={menuId}
          className={`workspace-nav ${menuOpen ? 'mobile-open' : ''}`}
          onClick={() => setMenuOpen(false)}
        >
          <NavLink
            to={admin ? '/admin' : moderation ? '/moderation' : '/dashboard'}
          >
            Tổng quan
          </NavLink>
          {moderation ? (
            <>
              <NavLink to="/moderation/reports">Hàng đợi báo cáo</NavLink>
              <NavLink to="/moderation/content">Nội dung</NavLink>
              <NavLink to="/moderation/audit">Nhật ký kiểm duyệt</NavLink>
            </>
          ) : admin ? (
            <>
              <NavLink to="/admin/users">Tài khoản</NavLink>
              <NavLink to="/admin/categories">Danh mục</NavLink>
              <NavLink to="/admin/usage">Dữ liệu / hạn mức</NavLink>
              <NavLink to="/admin/audit">Nhật ký</NavLink>
            </>
          ) : (
            <NavLink to="/profile">Hồ sơ</NavLink>
          )}
          {!admin && profile?.role === 'admin' && (
            <NavLink to="/admin">Quản trị hệ thống</NavLink>
          )}
          {!admin && !moderation && (
            <NavLink to="/history">Lịch sử làm bài</NavLink>
          )}
          {!admin && !moderation && (
            <>
              <NavLink to="/classes">Lớp học</NavLink>
              <NavLink to="/review">Ôn câu từng làm sai</NavLink>
              <NavLink to="/favorites">Đề yêu thích</NavLink>
              <NavLink to="/reports">Báo cáo của tôi</NavLink>
              <NavLink to="/creator">Không gian tác giả</NavLink>
              <NavLink to="/creator/banks">Ngân hàng câu hỏi</NavLink>
              <NavLink to="/creator/quizzes">Đề của tôi</NavLink>
            </>
          )}
          {['admin', 'moderator'].includes(profile?.role) && !moderation && (
            <NavLink to="/moderation">Kiểm duyệt</NavLink>
          )}
          <NavLink to="/explore">Khám phá đề thi</NavLink>
          <NavLink to="/">Về trang chủ</NavLink>
        </nav>
      </aside>
      <section>
        <Outlet />
      </section>
    </div>
  )
}
