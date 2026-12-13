import { useModerationQuery } from '../moderation/useModeration'
import { QueryState } from '../community/QueryState'
export default function UsagePage() {
  const query = useModerationQuery('get_platform_usage')
  return (
    <section>
      <h1>Dữ liệu và hạn mức</h1>
      <p>
        Số lượng dữ liệu đang lưu, gồm dữ liệu đã lưu trữ. Dung lượng database
        không phải toàn bộ usage hoặc quota tính phí của Supabase; xem thêm
        Dashboard nhà cung cấp trước khi vận hành.
      </p>
      <QueryState query={query}>
        {(data) => (
          <>
            <dl className="quiz-facts">
              {[
                [
                  'Database (MiB)',
                  (data.database_bytes / 1024 / 1024).toFixed(2),
                ],
                ['Tài khoản', data.profiles],
                ['Ngân hàng', data.banks],
                ['Câu nguồn', data.source_questions],
                ['Đề', data.quizzes],
                ['Version lưu giữ', data.versions],
                ['Lượt làm', data.attempts],
                ['Lớp', data.classes],
                ['Báo cáo', data.reports],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <h2>Giới hạn ứng dụng</h2>
            <ul>
              {Object.entries(data.limits).map(([key, value]) => (
                <li key={key}>
                  {
                    {
                      banks_per_owner: 'Ngân hàng/người',
                      questions_per_owner: 'Câu nguồn/người',
                      quizzes_per_owner: 'Đề/người',
                      versions_per_quiz: 'Version lưu giữ/đề',
                      retained_classes_per_teacher: 'Lớp lưu giữ/teacher',
                      retained_members_per_class: 'Thành viên lưu giữ/lớp',
                      assignments_per_class: 'Bài được giao/lớp',
                    }[key]
                  }
                  : {value}
                </li>
              ))}
            </ul>
            <p>
              Không xóa lịch sử thật để né giới hạn. Kiểm tra usage nhà cung cấp
              ở ngưỡng nội bộ 70% và 85%; chưa có monitor tự động.
            </p>
          </>
        )}
      </QueryState>
    </section>
  )
}
