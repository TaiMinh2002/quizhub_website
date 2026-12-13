import { Link } from 'react-router-dom'
import { QueryState } from '../community/QueryState'
import { useModerationQuery } from './useModeration'
export default function ModerationPage() {
  const query = useModerationQuery('get_admin_metrics')
  return (
    <section>
      <h1>Kiểm duyệt nội dung</h1>
      <p>
        Xử lý báo cáo và ẩn/khôi phục nội dung trong phạm vi được phép. Không có
        quyền đọc answer key, bài làm hoặc lớp của người khác.
      </p>
      <QueryState query={query}>
        {(data) => (
          <dl className="quiz-facts">
            {[
              ['Báo cáo mới', data.open_reports],
              ['Đang xem xét', data.in_review_reports],
              ['Đã xử lý', data.resolved_reports],
              ['Đã bác bỏ', data.rejected_reports],
              ['Đề đang ẩn', data.hidden_quizzes],
              ['Đánh giá đang ẩn', data.hidden_reviews],
            ].map(([label, n]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
        )}
      </QueryState>
      <div className="hero-actions">
        <Link className="button" to="/moderation/reports">
          Hàng đợi báo cáo
        </Link>
        <Link className="button button-secondary" to="/moderation/content">
          Nội dung đã ẩn
        </Link>
        <Link className="button button-secondary" to="/moderation/audit">
          Nhật ký kiểm duyệt
        </Link>
      </div>
    </section>
  )
}
