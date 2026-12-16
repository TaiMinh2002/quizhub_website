import { useTranslation } from '../../features/language/useLanguage'
import {
  BookOpen,
  Layers,
  Radio,
  ClipboardList,
  Folder,
  Heart,
  History,
  House,
  LayoutDashboard,
  Library,
  NotebookPen,
  School,
  Shield,
  UserRound,
  Flag,
  Compass,
  ListChecks,
  PanelLeft,
  ChevronDown,
} from 'lucide-react'
import { LearnerIdentity } from './StudyUI'
import { useId, useState } from 'react'
import { useAuth } from '../../features/auth/authContext'
import { NavLink, Outlet } from 'react-router-dom'
export function WorkspaceLayout({ admin = false, moderation = false }) {
  const t = useTranslation()
  const { profile } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const learning = !admin && !moderation
  return (
    <div className={learning ? 'workspace learning' : 'workspace'}>
      <aside>
        {learning ? (
          <LearnerIdentity profile={profile} />
        ) : (
          <h2>{admin ? 'Quản trị' : 'Kiểm duyệt'}</h2>
        )}
        <button
          className="workspace-menu-toggle button button-secondary"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <PanelLeft size={18} /> Menu{' '}
          {admin ? 'quản trị' : moderation ? 'kiểm duyệt' : 'học tập'}
          {learning && <ChevronDown size={17} />}
        </button>
        <nav
          aria-label={t('Điều hướng không gian làm việc')}
          id={menuId}
          className={`workspace-nav ${menuOpen ? 'mobile-open' : ''}`}
          onClick={() => setMenuOpen(false)}
        >
          {learning && <p className="nav-group">{t('Góc học tập')}</p>}
          <NavLink
            end
            to={admin ? '/admin' : moderation ? '/moderation' : '/dashboard'}
          >
            <LayoutDashboard size={18} /> {t('Tổng quan')}
          </NavLink>
          {moderation ? (
            <>
              <NavLink to="/moderation/reports">
                <Flag size={18} /> Hàng đợi báo cáo
              </NavLink>
              <NavLink to="/moderation/content">
                <BookOpen size={18} /> Nội dung
              </NavLink>
              <NavLink to="/moderation/audit">
                <History size={18} /> Nhật ký kiểm duyệt
              </NavLink>
            </>
          ) : admin ? (
            <>
              <NavLink to="/admin/users">
                <UserRound size={18} /> Tài khoản
              </NavLink>
              <NavLink to="/admin/categories">
                <Folder size={18} /> Danh mục
              </NavLink>
              <NavLink to="/admin/usage">
                <Library size={18} /> Dữ liệu / hạn mức
              </NavLink>
              <NavLink to="/admin/audit">
                <History size={18} /> Nhật ký
              </NavLink>
            </>
          ) : (
            <NavLink to="/profile">
              <UserRound size={18} /> {t('Hồ sơ')}
            </NavLink>
          )}
          {!admin && profile?.role === 'admin' && (
            <NavLink to="/admin">
              <Shield size={18} /> Quản trị hệ thống
            </NavLink>
          )}
          {learning && (
            <NavLink to="/history">
              <History size={18} /> {t('Lịch sử làm bài')}
            </NavLink>
          )}
          {learning && (
            <>
              <NavLink to="/classes">
                <School size={18} /> {t('Lớp học')}
              </NavLink>
              <NavLink to="/library">
                <Library size={18} /> {t('Thư viện học tập')}
              </NavLink>
              <NavLink to="/live">
                <Radio size={18} /> Live Quiz
              </NavLink>
              <NavLink to="/flashcards">
                <Layers size={18} /> {t('Flashcard')}
              </NavLink>
              <NavLink to="/review">
                <ListChecks size={18} /> {t('Ôn câu từng làm sai')}
              </NavLink>
              <NavLink to="/favorites">
                <Heart size={18} /> {t('Đề yêu thích')}
              </NavLink>
              <NavLink to="/reports">
                <Flag size={18} /> {t('Báo cáo của tôi')}
              </NavLink>
              <p className="nav-group">{t('Tác giả')}</p>
              <NavLink end to="/creator">
                <NotebookPen size={18} /> {t('Không gian tác giả')}
              </NavLink>
              <NavLink to="/creator/banks">
                <Library size={18} /> {t('Ngân hàng câu hỏi')}
              </NavLink>
              <NavLink to="/creator/media">
                <Library size={18} /> {t('Ảnh và audio')}
              </NavLink>
              <NavLink to="/creator/quizzes">
                <ClipboardList size={18} /> {t('Đề của tôi')}
              </NavLink>
            </>
          )}
          {learning && <p className="nav-group">{t('Liên kết')}</p>}
          {['admin', 'moderator'].includes(profile?.role) && !moderation && (
            <NavLink to="/moderation">
              <Shield size={18} /> Kiểm duyệt
            </NavLink>
          )}
          <NavLink to="/explore">
            <Compass size={18} /> {t('Khám phá đề thi')}
          </NavLink>
          <NavLink to="/">
            <House size={18} /> {t('Về trang chủ')}
          </NavLink>
        </nav>
      </aside>
      <section>
        <Outlet />
      </section>
    </div>
  )
}
