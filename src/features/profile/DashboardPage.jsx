import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useCommunityQuery } from '../community/useCommunity'
import { QueryState } from '../community/QueryState'
const ScoreChart = lazy(() => import('../analytics/ScoreChart'))
export default function DashboardPage() {
  const { profile } = useAuth(),
    [days, setDays] = useState(30)
  const query = useCommunityQuery('get_my_dashboard', { p_days: days })
  return (
    <section>
      <p className="eyebrow">GÓC HỌC TẬP</p>
      <h1>Xin chào, {profile.display_name}.</h1>
      <div className="hero-actions">
        <Link className="button" to="/explore">
          Khám phá danh mục
        </Link>
        <Link className="button button-secondary" to="/history">
          Lịch sử làm bài
        </Link>
        <Link className="button button-secondary" to="/review">
          Ôn câu từng làm sai
        </Link>
      </div>
      <label>
        Khoảng thống kê
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[7, 30, 90, 365].map((n) => (
            <option key={n} value={n}>
              {n} ngày
            </option>
          ))}
        </select>
      </label>
      <QueryState query={query}>
        {(data) => (
          <>
            <dl className="quiz-facts">
              {[
                ['Tổng lượt', data.attempt_count],
                ['Hoàn thành', data.completed_count],
                ['Đang làm', data.in_progress_count],
                ['Điểm trung bình', data.average_score ?? '—'],
                ['Điểm cao nhất', data.best_score ?? '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {data.pending_finalization > 0 && (
              <p>
                Còn {data.pending_finalization} lượt hết hạn chờ chốt.{' '}
                <button onClick={() => query.refetch()}>Chốt và tải lại</button>
              </p>
            )}
            <h2>Tiến độ theo ngày</h2>
            {data.timeline.length ? (
              <Suspense fallback={<p>Đang tải biểu đồ…</p>}>
                <ScoreChart rows={data.timeline} />
              </Suspense>
            ) : (
              <p>Chưa có lượt hoàn thành trong khoảng đã chọn.</p>
            )}
            <h2>Theo môn học</h2>
            {!data.subjects.length && <p>Chưa có dữ liệu.</p>}
            <ul>
              {data.subjects.map((row) => (
                <li key={row.subject_id}>
                  {row.name}: {row.count} lượt · {row.average_score ?? '—'}/10
                </li>
              ))}
            </ul>
            <h2>Độ chính xác theo chủ đề</h2>
            <p>
              Chỉ tính lượt đã được công bố đáp án, gồm cả câu bỏ trống. Dưới 5
              câu: chưa đủ dữ liệu.
            </p>
            <ul>
              {data.topics.map((row, i) => (
                <li key={`${row.topic_id}-${i}`}>
                  {row.name}:{' '}
                  {row.accuracy == null
                    ? 'Chưa đủ dữ liệu'
                    : `${row.accuracy}%`}{' '}
                  · {row.sample_count} câu
                </li>
              ))}
            </ul>
            {!data.topics.length && <p>Chưa có dữ liệu đáp án được công bố.</p>}
            <h2>5 lượt gần nhất</h2>
            {data.recent.map((row) => (
              <article className="list-card" key={row.attempt_id}>
                <Link
                  to={`/attempt/${row.attempt_id}${row.status === 'in_progress' ? '' : '/result'}`}
                >
                  {row.title}
                </Link>
                <p>
                  {row.status} · {row.score_10 ?? 'Đang làm'}
                </p>
              </article>
            ))}
          </>
        )}
      </QueryState>
    </section>
  )
}
