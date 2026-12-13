import { useState } from 'react'
import { QueryState, Pager } from '../community/QueryState'
import { useModerationQuery } from './useModeration'
export default function ModerationAuditPage() {
  const [page, setPage] = useState(0),
    query = useModerationQuery('list_moderation_audit', {
      p_offset: page * 24,
      p_limit: 24,
    })
  return (
    <section>
      <h1>Nhật ký kiểm duyệt</h1>
      <p>
        Chỉ thao tác nội dung và báo cáo; thay đổi tài khoản/danh mục nằm trong
        nhật ký admin.
      </p>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.length && <p>Chưa có thao tác.</p>}
            {data.map((r) => (
              <article className="list-card" key={r.id}>
                <h2>
                  {{
                    moderate_quiz: 'Ẩn/khôi phục đề',
                    moderate_review: 'Ẩn/khôi phục đánh giá',
                    resolve_report: 'Xử lý báo cáo',
                  }[r.action] || r.action}
                </h2>
                <p>
                  {r.actor_name} ·{' '}
                  {new Date(r.created_at).toLocaleString('vi-VN')}
                </p>
                <p>
                  {{
                    visible: 'Hiển thị',
                    hidden: 'Đã ẩn',
                    open: 'Mới',
                    in_review: 'Đang xem xét',
                    resolved: 'Đã xử lý',
                    rejected: 'Bác bỏ',
                  }[r.metadata.before] || r.metadata.before}{' '}
                  →{' '}
                  {{
                    visible: 'Hiển thị',
                    hidden: 'Đã ẩn',
                    open: 'Mới',
                    in_review: 'Đang xem xét',
                    resolved: 'Đã xử lý',
                    rejected: 'Bác bỏ',
                  }[r.metadata.after] || r.metadata.after}
                </p>
                <p className="plain-text">{r.metadata.reason}</p>
              </article>
            ))}
            <Pager page={page} setPage={setPage} count={data.length} />
          </>
        )}
      </QueryState>
    </section>
  )
}
