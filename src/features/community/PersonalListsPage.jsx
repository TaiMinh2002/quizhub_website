import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Clock,
  Flag,
  Heart,
  ListChecks,
  MessageSquareText,
} from 'lucide-react'
import { useCommunityQuery, useCommunityAction } from './useCommunity'
import { QueryState, Pager } from './QueryState'
import { reasons } from './reasons'
import { StudyHeader, StudyEmpty } from '../../components/layout/StudyUI'
import { difficulties } from '../../lib/quizTypes'

const statuses = {
  open: 'Đã gửi',
  in_review: 'Đang xem xét',
  resolved: 'Đã xử lý',
  rejected: 'Đã từ chối',
}
const targets = { quiz: 'Đề thi', version_item: 'Câu hỏi', review: 'Đánh giá' }

function ReportCard({ row }) {
  return (
    <article className="study-panel report-card">
      <div className="panel-head">
        <h2>
          <Flag />
          {reasons[row.reason]}
        </h2>
        <span
          className="study-tag"
          data-tone={
            row.status === 'resolved'
              ? 'green'
              : row.status === 'rejected'
                ? 'orange'
                : 'blue'
          }
        >
          {statuses[row.status]}
        </span>
      </div>
      <p>
        {targets[row.target_type]} ·{' '}
        {new Date(row.created_at).toLocaleString('vi-VN')}
      </p>
      {row.details && <p className="plain-text">{row.details}</p>}
      {row.resolution && (
        <div className="report-reply">
          <h3>
            <MessageSquareText size={18} />
            Phản hồi
          </h3>
          {row.resolution}
        </div>
      )}
    </article>
  )
}

function FavoriteCard({ row, action }) {
  const id = row.quiz_id || row.id
  return (
    <article className="study-panel favorite-card">
      <div className="panel-head">
        <span className="study-tag">{row.subject_name}</span>
        <button
          className="icon-button"
          aria-label={`Bỏ yêu thích ${row.title}`}
          title="Bỏ yêu thích"
          disabled={action.busy}
          onClick={() =>
            action.run('toggle_favorite', { p_quiz_id: id, p_favorite: false })
          }
        >
          <Heart fill="currentColor" size={20} />
        </button>
      </div>
      <h2>
        <Link to={`/quiz/${id}`}>{row.title}</Link>
      </h2>
      <p>
        {difficulties[row.difficulty]} · {row.author_name}
      </p>
      <div className="favorite-details">
        <span>
          <ListChecks size={16} />
          {row.question_count} câu
        </span>
        <span>
          <Clock size={16} />
          {row.duration_seconds
            ? Math.round(row.duration_seconds / 60) + ' phút'
            : 'Không giới hạn'}
        </span>
      </div>
      <Link to={`/quiz/${id}`}>
        Xem đề <ArrowRight size={16} />
      </Link>
    </article>
  )
}

export default function PersonalListsPage({ reports = false }) {
  const [page, setPage] = useState(0)
  const query = useCommunityQuery(
    reports ? 'list_my_reports' : 'list_my_favorites',
    { p_offset: page * 24, p_limit: 24 },
  )
  const action = useCommunityAction()
  return (
    <section>
      <StudyHeader
        art={reports ? 'reports' : 'favorites'}
        title={reports ? 'Báo cáo của tôi' : 'Đề yêu thích'}
        description={
          reports
            ? 'Theo dõi cách xử lý những nội dung bạn đã báo cáo.'
            : 'Mở lại những đề bạn đã lưu và vẫn còn quyền truy cập.'
        }
      />
      <p role="status">{action.message}</p>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.length ? (
              reports ? (
                <StudyEmpty icon={Flag} title="Chưa có báo cáo">
                  <p>
                    Khi phát hiện lỗi trong đề thi, hãy chọn “Báo cáo nội dung”.
                    Bạn có thể xem phản hồi tại đây.
                  </p>
                </StudyEmpty>
              ) : (
                <StudyEmpty icon={Heart} title="Bạn chưa lưu đề nào">
                  <p>
                    Chọn “Yêu thích” trên trang đề thi để lưu lại cho lần học
                    sau.
                  </p>
                  <Link className="button" to="/explore">
                    Khám phá đề thi <ArrowRight size={17} />
                  </Link>
                </StudyEmpty>
              )
            ) : (
              <div className={reports ? 'report-list' : 'study-cards'}>
                {data.map((row) =>
                  reports ? (
                    <ReportCard key={row.id} row={row} />
                  ) : (
                    <FavoriteCard
                      key={row.id || row.quiz_id}
                      row={row}
                      action={action}
                    />
                  ),
                )}
              </div>
            )}
            <Pager page={page} setPage={setPage} count={data.length} />
          </>
        )}
      </QueryState>
    </section>
  )
}
