import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Compass,
  Goal,
  History,
  Hourglass,
  Library,
  ListChecks,
  NotebookPen,
  School,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { useCommunityQuery } from '../community/useCommunity'
import { QueryState } from '../community/QueryState'
const ScoreChart = lazy(() => import('../analytics/ScoreChart'))

const metrics = [
  ['attempt_count', 'Tổng lượt', ClipboardList, 'blue'],
  ['completed_count', 'Hoàn thành', CheckCheck, 'green'],
  ['in_progress_count', 'Đang làm', Hourglass, 'orange'],
  ['average_score', 'Điểm trung bình', Goal, 'purple'],
  ['best_score', 'Điểm cao nhất', Trophy, 'pink'],
]

function FirstSteps() {
  return (
    <section className="first-steps">
      <h2>Bắt đầu từ đâu?</h2>
      <div className="study-cards">
        {[
          [
            '/explore',
            Compass,
            'Chọn đề luyện tập',
            'Tìm đề theo môn và độ khó.',
            'blue',
          ],
          [
            '/classes',
            School,
            'Tham gia lớp',
            'Nhập mã lớp từ giáo viên.',
            'green',
          ],
          [
            '/creator',
            NotebookPen,
            'Tạo đề của bạn',
            'Soạn câu hỏi và chia sẻ đề.',
            'purple',
          ],
        ].map(([path, Icon, title, copy, tone]) => (
          <Link
            className="study-panel step-link"
            key={path}
            to={path}
            data-tone={tone}
          >
            <span className="study-icon">
              <Icon />
            </span>
            <h3>{title}</h3>
            <p>{copy}</p>
            <ArrowRight size={20} />
          </Link>
        ))}
      </div>
    </section>
  )
}

function RecentAttempts({ rows }) {
  return (
    <section className="study-panel recent-panel">
      <div className="panel-head">
        <h2>
          <History />Lượt làm bài gần đây
        </h2>
        <Link to="/history">
          Xem tất cả <ArrowRight size={16} />
        </Link>
      </div>
      {rows.map((row) => {
        const ongoing = row.status === 'in_progress'
        return (
          <Link
            key={row.attempt_id}
            className="recent-row"
            to={`/attempt/${row.attempt_id}${ongoing ? '' : '/result'}`}
          >
            <span className="study-icon">
              <BookOpen size={19} />
            </span>
            <div>
              <strong>{row.title}</strong>
              <p>
                {ongoing
                  ? 'Đang làm'
                  : row.status === 'expired'
                    ? 'Hết hạn'
                    : 'Đã nộp'}{' '}
                · {new Date(row.started_at).toLocaleDateString('vi-VN')}
              </p>
            </div>
            <b>
              {ongoing
                ? 'Tiếp tục'
                : row.score_10 == null
                  ? 'Xem kết quả'
                  : `${row.score_10}/10`}
            </b>
            <ChevronRight size={17} />
          </Link>
        )
      })}
    </section>
  )
}

function Breakdown({ data }) {
  return (
    <div className="progress-grid">
      <section className="study-panel">
        <h2>
          <ChartNoAxesCombined />
          Tiến độ theo ngày
        </h2>
        <Suspense fallback={<p>Đang tải biểu đồ…</p>}>
          <ScoreChart rows={data.timeline} />
        </Suspense>
      </section>
      <section className="study-panel">
        <h2>
          <Library />
          Theo môn học
        </h2>
        {!data.subjects.length && <p>Chưa có điểm theo môn học.</p>}
        {data.subjects.map((row, index) => (
          <div
            className="study-meter"
            key={row.subject_id}
            data-tone={metrics[index % metrics.length][3]}
          >
            <div>
              <strong>{row.name}</strong>
              <b>{row.average_score ?? '—'}/10</b>
            </div>
            <progress
              value={row.average_score ?? 0}
              max={10}
              aria-label={`Điểm trung bình ${row.name}`}
            />
            <small>{row.count} lượt làm bài</small>
          </div>
        ))}
      </section>
      <section className="study-panel topic-panel">
        <h2>
          <Goal />
          Độ chính xác theo chủ đề
        </h2>
        <p>
          Tính cả câu bỏ trống trong các bài đã công bố đáp án. Cần ít nhất 5
          câu cho mỗi chủ đề.
        </p>
        {data.topics.map((row, i) => (
          <div className="topic-row" key={`${row.topic_id}-${i}`}>
            <strong>{row.name}</strong>
            <span>
              {row.accuracy == null ? 'Chưa đủ dữ liệu' : `${row.accuracy}%`} ·{' '}
              {row.sample_count} câu
            </span>
          </div>
        ))}
        {!data.topics.length && <p>Chưa có dữ liệu đáp án được công bố.</p>}
      </section>
    </div>
  )
}

export default function DashboardPage() {
  const { profile } = useAuth()
  const [days, setDays] = useState(30)
  const query = useCommunityQuery('get_my_dashboard', { p_days: days })
  return (
    <section className="dashboard">
      <header className="welcome">
        <p>
          <Sparkles size={17} /> Góc học tập
        </p>
        <h1>Xin chào, {profile.display_name}!</h1>
        <div className="study-actions">
          <Link className="button" to="/explore">
            Khám phá đề thi <ArrowRight size={17} />
          </Link>
          <Link className="button button-secondary" to="/review">
            <ListChecks size={17} />
            Ôn câu sai
          </Link>
        </div>
      </header>
      <div className="panel-head dashboard-period">
        <h2>Tổng quan học tập</h2>
        <label>
          <CalendarDays size={17} aria-hidden="true" />
          <select
            aria-label="Khoảng thống kê"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            {[7, 30, 90, 365].map((n) => (
              <option key={n} value={n}>
                {n} ngày qua
              </option>
            ))}
          </select>
        </label>
      </div>
      <QueryState query={query}>
        {(data) => (
          <>
            <dl className="metric-grid">
              {metrics.map(([key, label, Icon, tone]) => (
                <div key={key} data-tone={tone}>
                  <dt>
                    <span className="study-icon">
                      <Icon size={21} />
                    </span>
                    {label}
                  </dt>
                  <dd>
                    {data[key] ?? '—'}
                    {key.endsWith('_score') && <small> /10</small>}
                  </dd>
                </div>
              ))}
            </dl>
            {data.pending_finalization > 0 && (
              <p role="status">
                Còn {data.pending_finalization} lượt hết hạn chờ chốt.{' '}
                <button
                  className="button button-secondary"
                  onClick={() => query.refetch()}
                >
                  Chốt và tải lại
                </button>
              </p>
            )}
            {data.timeline.length ? (
              <Breakdown data={data} />
            ) : !data.recent.length && !data.attempt_count ? (
              <FirstSteps />
            ) : (
              <p className="study-panel">
                Chưa có lượt hoàn thành trong khoảng đã chọn.
              </p>
            )}
            {data.recent.length > 0 && <RecentAttempts rows={data.recent} />}
          </>
        )}
      </QueryState>
    </section>
  )
}
