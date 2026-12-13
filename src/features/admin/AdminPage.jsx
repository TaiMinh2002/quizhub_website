import { Link } from 'react-router-dom'
export default function AdminPage() {
  return (
    <section>
      <h1>Quản trị hệ thống</h1>
      <p>Quản lý tài khoản, danh mục và theo dõi thay đổi quyền truy cập.</p>
      <div className="hero-actions">
        <Link className="button" to="/moderation">
          Kiểm duyệt
        </Link>
        <Link className="button button-secondary" to="/admin/usage">
          Dữ liệu / hạn mức
        </Link>
        <Link className="button" to="/admin/users">
          Tài khoản
        </Link>
        <Link className="button button-secondary" to="/admin/categories">
          Danh mục
        </Link>
        <Link className="button button-secondary" to="/admin/audit">
          Nhật ký
        </Link>
      </div>
    </section>
  )
}
