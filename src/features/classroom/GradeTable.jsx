import { Fragment, useId, useState } from 'react'
import { ChevronDown, History } from 'lucide-react'
import { Link } from 'react-router-dom'
import { elapsed } from '../../lib/elapsed'
import { Schedule } from '../catalog/QuizMetrics'
import { QueryState, Pager } from '../community/QueryState'
import { gradeStatuses } from './api'
import { useClassroomQuery } from './useClassroom'

const pageSize = 24
const attemptLabels = {
  submitted: 'Đã nộp',
  expired: 'Hết giờ',
  in_progress: 'Đang làm',
}

function submissionPath(gradebookPath, attemptId) {
  return `${gradebookPath}/submission/${attemptId}`
}

function AttemptDetails({ assignmentId, gradebookPath, student }) {
  const [page, setPage] = useState(0)
  const query = useClassroomQuery('get_assignment_attempts', {
    p_assignment_id: assignmentId,
    p_user_id: student.user_id,
    p_offset: page * pageSize,
    p_limit: pageSize,
  })
  return (
    <div className="grade-attempts">
      <h3>
        <History size={18} />
        Lượt làm của {student.display_name}
      </h3>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.items.length && <p>Chưa có lượt làm trên trang này.</p>}
            <ul>
              {data.items.map((a) => (
                <li key={a.attempt_id}>
                  <span>
                    Bắt đầu <Schedule value={a.started_at} />
                  </span>
                  <span>{attemptLabels[a.status] ?? 'Chưa chốt'}</span>
                  <span>Thời gian {elapsed(a.duration_seconds)}</span>
                  <strong>
                    {a.score_10 == null ? 'Chưa chốt điểm' : a.score_10 + '/10'}
                  </strong>
                  {a.status === 'submitted' && (
                    <Link to={submissionPath(gradebookPath, a.attempt_id)}>
                      Xem bài đã nộp
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <Pager
              page={page}
              setPage={setPage}
              count={data.total - page * pageSize}
              limit={pageSize + 1}
            />
          </>
        )}
      </QueryState>
    </div>
  )
}

const tones = {
  completed: 'green',
  in_progress: 'blue',
  pending_finalization: 'orange',
}
export function GradeTable({ assignmentId, gradebookPath, rows }) {
  const [expanded, setExpanded] = useState(null)
  const detailId = useId()
  return (
    <table className="grade-table">
      <caption className="sr-only">
        Kết quả tốt nhất của từng học viên trong bài được giao
      </caption>
      <thead>
        <tr>
          <th scope="col">Học viên</th>
          <th scope="col">Trạng thái</th>
          <th scope="col">Điểm /10</th>
          <th scope="col">Thời gian</th>
          <th scope="col">Kết thúc</th>
          <th scope="col">Số lượt</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const open = expanded === row.user_id
          const submission = row.attempts?.find(
            (attempt) => attempt.status === 'submitted',
          )
          const status = submission ? 'Đã nộp' : gradeStatuses[row.status]
          const toggle = () => setExpanded(open ? null : row.user_id)
          return (
            <Fragment key={row.user_id}>
              <tr className="grade-row" data-open={open}>
                <td>
                  <div className="grade-learner">
                    <span aria-hidden="true">
                      {Array.from(
                        row.display_name.trim(),
                      )[0]?.toLocaleUpperCase('vi')}
                    </span>
                    <div>
                      {submission ? (
                        <Link
                          className="grade-student-link"
                          to={submissionPath(
                            gradebookPath,
                            submission.attempt_id,
                          )}
                        >
                          {row.display_name}
                        </Link>
                      ) : row.attempt_count ? (
                        <button
                          type="button"
                          className="grade-student-link"
                          aria-expanded={open}
                          aria-controls={open ? detailId : undefined}
                          onClick={toggle}
                        >
                          {row.display_name}
                        </button>
                      ) : (
                        row.display_name
                      )}
                      {!row.membership_active && <small>Đã thu hồi</small>}
                    </div>
                  </div>
                </td>
                <td>
                  <span
                    className="study-tag"
                    data-tone={tones[row.status] ?? 'neutral'}
                  >
                    {status}
                  </span>
                </td>
                <td>
                  <strong>{row.best_score ?? '—'}</strong>
                  {row.best_score != null && (
                    <small className="grade-unit-mobile" aria-hidden="true">
                      {' '}
                      /10
                    </small>
                  )}
                </td>
                <td>
                  <span className="grade-mobile-label">Thời gian</span>
                  {elapsed(row.duration_seconds)}
                </td>
                <td>
                  <span className="grade-mobile-label">Kết thúc</span>
                  <Schedule value={row.finished_at} fallback="—" />
                </td>
                <td>
                  {row.attempt_count ? (
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={open ? detailId : undefined}
                      aria-label={`Xem lượt của ${row.display_name}, ${row.attempt_count} lượt`}
                      onClick={toggle}
                    >
                      {row.attempt_count} lượt <ChevronDown size={16} />
                    </button>
                  ) : (
                    <span className="grade-no-attempts">0 lượt</span>
                  )}
                </td>
              </tr>
              {open && (
                <tr id={detailId}>
                  <td colSpan={6}>
                    <AttemptDetails
                      assignmentId={assignmentId}
                      gradebookPath={gradebookPath}
                      student={row}
                    />
                  </td>
                </tr>
              )}
            </Fragment>
          )
        })}
      </tbody>
    </table>
  )
}
