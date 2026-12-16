import { lazy, Suspense } from 'react'
import { ChartColumn, ChartPie, UsersRound, Target, Star } from 'lucide-react'
import { gradeStatuses } from './api'

const GradeChart = lazy(() => import('./GradeChart'))
const percent = (value) => (value == null ? '—' : value + '%')

function Progress({ data }) {
  const stats = [
    ['completed', data.completed_count],
    ['in_progress', data.in_progress_count],
    ['not_started', data.not_started_count],
  ]
  if (data.pending_count)
    stats.push(['pending_finalization', data.pending_count])
  let end = 0
  const arcs = stats.map(([status, count]) => {
    const start = end
    end += data.assigned_count ? count / data.assigned_count : 0
    return `var(--${status}) ${start}turn ${end}turn`
  })
  return (
    <div className="grade-progress">
      <div
        className="grade-ring"
        style={
          data.assigned_count
            ? { backgroundImage: `conic-gradient(${arcs.join(',')})` }
            : undefined
        }
      >
        <div>
          <strong>{percent(data.completion_rate)}</strong>
          <span>Hoàn thành</span>
        </div>
      </div>
      <ul>
        {stats.map(([status, count]) => (
          <li key={status}>
            <span style={{ backgroundColor: `var(--${status})` }} />
            {gradeStatuses[status]}
            <strong>{count}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function GradeSummary({ data }) {
  return (
    <div className="grade-overview">
      <section className="study-panel">
        <div className="panel-head">
          <h2>
            <ChartPie />
            Tiến độ làm bài
          </h2>
          <span className="study-tag">
            <UsersRound size={15} />
            {data.assigned_count} người nhận
          </span>
        </div>
        <Progress data={data} />
        <div className="grade-averages">
          <div>
            <Star size={18} />
            Điểm trung bình
            <strong>
              {data.average_score ?? '—'}
              {data.average_score != null && <small> /10</small>}
            </strong>
          </div>
          <div>
            <Target size={18} />
            Tỷ lệ đạt<strong>{percent(data.passing_rate)}</strong>
          </div>
        </div>
      </section>
      <section className="study-panel">
        <div className="panel-head">
          <h2>
            <ChartColumn />
            Phân bố điểm
          </h2>
          <span className="grade-unit">Số người</span>
        </div>
        {data.completed_count ? (
          <Suspense fallback={<p className="grade-empty">Đang tải biểu đồ…</p>}>
            <GradeChart counts={data.distribution} />
          </Suspense>
        ) : (
          <div className="grade-empty">
            <span className="study-icon">
              <ChartColumn />
            </span>
            Biểu đồ sẽ xuất hiện khi có điểm.
          </div>
        )}
      </section>
    </div>
  )
}
