import { lazy, Suspense, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useClassroomQuery } from './useClassroom'
import { QueryState, Pager } from '../community/QueryState'
import {
  classroomRpc,
  resultParams,
  gradeRow,
  gradeColumns,
  gradeStatuses,
} from './api'
import { errorMessage } from '../../lib/errors'
const GradeChart = lazy(() => import('./GradeChart'))
function AttemptDetails({ assignmentId, userId }) {
  const [page, setPage] = useState(0),
    query = useClassroomQuery('get_assignment_attempts', {
      p_assignment_id: assignmentId,
      p_user_id: userId,
      p_offset: page * 24,
      p_limit: 24,
    })
  return (
    <QueryState query={query}>
      {(data) => (
        <>
          <ul>
            {data.items.map((a) => (
              <li key={a.attempt_id}>
                {new Date(a.started_at).toLocaleString('vi-VN')} · {a.status} ·{' '}
                {a.score_10 == null ? 'Chưa chốt' : `${a.score_10}/10`} ·{' '}
                {a.duration_seconds ?? '—'} giây
              </li>
            ))}
          </ul>
          <Pager page={page} setPage={setPage} count={data.items.length} />
        </>
      )}
    </QueryState>
  )
}
export default function AssignmentResultsPage() {
  const { id, assignmentId } = useParams(),
    [page, setPage] = useState(0),
    [filters, setFilters] = useState({
      status: '',
      search: '',
      includeRemoved: false,
    }),
    [search, setSearch] = useState(''),
    [message, setMessage] = useState(''),
    [exporting, setExporting] = useState(false),
    [expanded, setExpanded] = useState(null)
  const detail = useClassroomQuery('get_assignment_detail', {
    p_assignment_id: assignmentId,
  })
  const query = useClassroomQuery(
    'get_assignment_results',
    resultParams(assignmentId, filters, page * 24),
    Boolean(detail.data?.is_teacher && detail.data?.class_id === id),
  )
  function filter(change) {
    setFilters({ ...filters, ...change })
    setPage(0)
    setExpanded(null)
    setMessage('')
  }
  async function download() {
    setExporting(true)
    setMessage('')
    try {
      // The class roster is capped at 50 retained members: one authorized page is a complete export.
      const data = await classroomRpc(
        'get_assignment_results',
        resultParams(assignmentId, filters, 0, 50),
      )
      if (data.pending_finalization)
        throw new Error(
          'Còn bài chờ chốt; hãy tải lại trước khi xuất bảng điểm.',
        )
      if (data.filtered_count > 50)
        throw new Error(
          'Roster vượt giới hạn xuất. Vui lòng kiểm tra cấu hình lớp.',
        )
      const x = await import('../tools/workbook')
      x.downloadWorkbook(
        await x.exportWorkbook(
          gradeColumns,
          data.items.map(gradeRow),
          'Gradebook',
        ),
        'quizhub-gradebook.xlsx',
      )
      setMessage(
        `Đã xuất ${data.items.length} người theo bộ lọc. Ô điểm trống là chưa có kết quả, khác điểm 0.`,
      )
    } catch (e) {
      setMessage(errorMessage(e))
    } finally {
      setExporting(false)
    }
  }
  return (
    <section>
      <Link to={`/classes/${id}/assignments/${assignmentId}`}>
        ← Bài được giao
      </Link>
      <h1>Bảng điểm lớp</h1>
      <QueryState query={detail}>
        {(d) =>
          !d.is_teacher || d.class_id !== id ? (
            <p role="alert">Bạn không có quyền xem bảng điểm của lớp này.</p>
          ) : (
            <>
              <p>
                {d.assignment_title} · Version {d.version_no}. Chỉ lượt thuộc
                bài được giao này, lấy điểm cao nhất mỗi người; hòa điểm ưu tiên
                lượt kết thúc sớm.
              </p>
              <form
                className="search-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  filter({ search })
                }}
              >
                <label>
                  Tìm tên người học
                  <input
                    maxLength={100}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <button className="button">Lọc tên</button>
              </form>
              <label>
                Lọc trạng thái
                <select
                  value={filters.status}
                  onChange={(e) => filter({ status: e.target.value })}
                >
                  <option value="">Tất cả</option>
                  {Object.entries(gradeStatuses).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={filters.includeRemoved}
                  onChange={(e) => filter({ includeRemoved: e.target.checked })}
                />
                Hiện cả người đã bị thu hồi (không tính vào tổng hợp)
              </label>
              <QueryState query={query}>
                {(data) => (
                  <>
                    <dl className="quiz-facts">
                      {[
                        ['Được giao còn hiệu lực', data.assigned_count],
                        ['Đã hoàn thành', data.completed_count],
                        ['Chưa làm', data.not_started_count],
                        ['Đang làm', data.in_progress_count],
                        ['Điểm trung bình', data.average_score ?? 'N/A'],
                        [
                          'Tỷ lệ hoàn thành',
                          data.completion_rate == null
                            ? 'N/A'
                            : `${data.completion_rate}%`,
                        ],
                        [
                          'Tỷ lệ đạt',
                          data.passing_rate == null
                            ? 'N/A'
                            : `${data.passing_rate}%`,
                        ],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <p>
                      Thống kê tính toàn bộ người nhận còn hiệu lực; bộ lọc chỉ
                      áp dụng danh sách và file xuất. Chưa có kết quả giữ ô
                      trống, không gán 0.
                    </p>
                    {data.pending_finalization > 0 && (
                      <p role="status">
                        Còn {data.pending_finalization} lượt chờ chốt.{' '}
                        <button onClick={() => query.refetch()}>
                          Chốt batch tiếp và tải lại
                        </button>
                      </p>
                    )}
                    <h2>Phân bố điểm</h2>
                    <Suspense fallback={<p>Đang tải biểu đồ…</p>}>
                      <GradeChart counts={data.distribution} />
                    </Suspense>
                    <button
                      className="button"
                      disabled={exporting || data.pending_finalization > 0}
                      onClick={download}
                    >
                      Xuất bảng điểm .xlsx
                    </button>
                    <p role="status">{message}</p>
                    <p>{data.filtered_count} người phù hợp</p>
                    <div className="table-scroll">
                      <table>
                        <caption>
                          Điểm tốt nhất trong bài được giao, không email
                        </caption>
                        <thead>
                          <tr>
                            <th>Tên hiển thị</th>
                            <th>Thành viên</th>
                            <th>Trạng thái</th>
                            <th>Số lượt</th>
                            <th>Điểm /10</th>
                            <th>Thời gian</th>
                            <th>Kết thúc</th>
                            <th>Lượt chi tiết</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.items.map((r) => (
                            <tr key={r.user_id}>
                              <td>{r.display_name}</td>
                              <td>
                                {r.membership_active
                                  ? 'Còn hiệu lực'
                                  : 'Đã thu hồi'}
                              </td>
                              <td>{gradeStatuses[r.status]}</td>
                              <td>{r.attempt_count}</td>
                              <td>{r.best_score ?? '—'}</td>
                              <td>
                                {r.duration_seconds == null
                                  ? '—'
                                  : `${r.duration_seconds} giây`}
                              </td>
                              <td>
                                {r.finished_at
                                  ? new Date(r.finished_at).toLocaleString(
                                      'vi-VN',
                                    )
                                  : '—'}
                              </td>
                              <td>
                                <button
                                  className="button button-secondary"
                                  disabled={!r.attempt_count}
                                  aria-expanded={expanded === r.user_id}
                                  onClick={() =>
                                    setExpanded(
                                      expanded === r.user_id ? null : r.user_id,
                                    )
                                  }
                                >
                                  Xem lượt của {r.display_name}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {expanded && (
                      <AttemptDetails
                        key={expanded}
                        assignmentId={assignmentId}
                        userId={expanded}
                      />
                    )}
                    {!data.items.length && (
                      <p>Chưa có người học phù hợp bộ lọc.</p>
                    )}
                    <Pager
                      page={page}
                      setPage={setPage}
                      count={data.items.length}
                    />
                  </>
                )}
              </QueryState>
            </>
          )
        }
      </QueryState>
    </section>
  )
}
