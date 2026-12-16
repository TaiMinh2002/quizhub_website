import { useRef, useState } from 'react'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ClipboardList,
  Download,
  FileStack,
  Hourglass,
  Info,
  ListChecks,
  RotateCcw,
  School,
  Search,
  SearchX,
} from 'lucide-react'
import { StudyEmpty } from '../../components/layout/StudyUI'
import { errorMessage } from '../../lib/errors'
import { useAuth } from '../auth/authContext'
import { QueryState, Pager } from '../community/QueryState'
import { RoomToolbar } from './ClassroomUI'
import { GradeSummary } from './GradeSummary'
import { GradeTable } from './GradeTable'
import { useClassroomQuery } from './useClassroom'
import {
  classroomRpc,
  resultParams,
  gradeRow,
  gradeColumns,
  gradeStatuses,
} from './api'

const initialFilters = { status: '', search: '', includeRemoved: false }
const pageSize = 24

function Gradebook({ detail, assignmentId, back, userId }) {
  const [page, setPage] = useState(0)
  const [filters, setFilters] = useState(initialFilters)
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [exporting, setExporting] = useState(false)
  const list = useRef(null)
  const client = useQueryClient()
  // This component is keyed by teacher and assignment. Keep only the overview
  // visible while the server refreshes a filtered or paginated list.
  const query = useClassroomQuery(
    'get_assignment_results',
    resultParams(assignmentId, filters, page * pageSize),
    true,
    keepPreviousData,
  )
  const draft = search.trim() !== filters.search
  const filtered = Boolean(
    filters.search || filters.status || filters.includeRemoved,
  )
  function filter(change) {
    setFilters({ ...filters, search: search.trim(), ...change })
    setPage(0)
    setMessage('')
  }
  function reset() {
    setSearch('')
    filter(initialFilters)
  }
  function changePage(next) {
    setPage(next)
    list.current.focus({ preventScroll: true })
    list.current.scrollIntoView({ block: 'start' })
  }
  function refresh() {
    setMessage('')
    query.refetch()
    client.invalidateQueries({
      queryKey: [
        'classroom',
        userId,
        'get_assignment_attempts',
        { p_assignment_id: assignmentId },
      ],
    })
    client.invalidateQueries({
      queryKey: [
        'classroom',
        userId,
        'get_assignment_detail',
        { p_assignment_id: assignmentId },
      ],
    })
  }
  async function download() {
    setExporting(true)
    setMessage('')
    try {
      const data = await classroomRpc(
        'get_assignment_results',
        resultParams(assignmentId, filters, 0, 50),
      )
      if (data.pending_finalization) {
        setMessage(
          'Vẫn còn lượt chờ chốt. Hãy làm mới trước khi xuất bảng điểm.',
        )
        return
      }
      if (
        data.filtered_count !== data.items.length ||
        data.filtered_count > 50
      ) {
        setMessage('Chưa tải đủ danh sách. Hãy làm mới và thử lại.')
        return
      }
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
        `Đã xuất bảng điểm của ${data.items.length} người. Ô điểm trống nghĩa là chưa có kết quả.`,
      )
    } catch (e) {
      setMessage(errorMessage(e))
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <RoomToolbar
        to={back}
        label="Bài được giao"
        busy={query.isFetching || exporting}
        refresh={refresh}
      />
      <header className="quiz-cover grade-cover">
        <div>
          <div className="quiz-subject">
            <span>
              <School size={17} />
              {detail.class_name}
            </span>
          </div>
          <h1>Bảng điểm lớp</h1>
          <div className="quiz-byline">
            <span>
              <ClipboardList size={16} />
              {detail.assignment_title}
            </span>
            <span>
              <FileStack size={16} />
              Phiên bản {detail.version_no}
            </span>
          </div>
        </div>
      </header>
      <QueryState query={query}>
        {(data) => (
          <>
            <GradeSummary data={data} />
            {data.pending_finalization > 0 && (
              <div className="grade-pending" role="status">
                <Hourglass size={18} /> Còn {data.pending_finalization} lượt chờ
                chốt.
                <button
                  className="button button-secondary"
                  onClick={refresh}
                  disabled={query.isFetching}
                >
                  Chốt tiếp và tải lại
                </button>
              </div>
            )}
            <section
              className="study-panel grade-list"
              ref={list}
              tabIndex={-1}
              aria-label="Kết quả học viên"
            >
              <div className="grade-controls">
                <div className="room-section-head">
                  <h2>
                    <ListChecks />
                    Kết quả học viên
                  </h2>
                  <button
                    className="button"
                    disabled={
                      exporting ||
                      query.isFetching ||
                      draft ||
                      data.pending_finalization > 0 ||
                      !data.filtered_count
                    }
                    onClick={download}
                  >
                    <Download size={17} />
                    {exporting ? 'Đang xuất…' : 'Xuất bảng điểm .xlsx'}
                  </button>
                </div>
                <p>
                  Bộ lọc áp dụng cho danh sách và file Excel. Thống kê phía trên
                  tính tất cả người nhận còn hiệu lực.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    filter({})
                  }}
                  className="grade-filters"
                >
                  <label className="room-search">
                    <Search size={17} />
                    <input
                      type="search"
                      aria-label="Tìm tên người học"
                      placeholder="Tìm tên người học"
                      maxLength={100}
                      disabled={exporting}
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value)
                        setMessage('')
                      }}
                    />
                  </label>
                  <button
                    className="button button-secondary"
                    disabled={exporting}
                  >
                    Lọc tên
                  </button>
                  <select
                    aria-label="Lọc trạng thái"
                    value={filters.status}
                    disabled={exporting}
                    onChange={(e) => filter({ status: e.target.value })}
                  >
                    <option value="">Tất cả trạng thái</option>
                    {Object.entries(gradeStatuses).map(([key, label]) => (
                      <option value={key} key={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      disabled={exporting}
                      checked={filters.includeRemoved}
                      onChange={(e) =>
                        filter({ includeRemoved: e.target.checked })
                      }
                    />
                    Hiện cả người đã bị thu hồi bài
                  </label>
                </form>
                <div className="grade-match">
                  <span aria-live="polite">
                    {query.isPlaceholderData
                      ? 'Đang tải danh sách…'
                      : data.filtered_count + ' người phù hợp'}
                  </span>
                  {(filtered || draft) && (
                    <button type="button" disabled={exporting} onClick={reset}>
                      <RotateCcw size={15} />
                      Đặt lại bộ lọc
                    </button>
                  )}
                </div>
                {draft && (
                  <p>
                    Chọn “Lọc tên” hoặc nhấn Enter để cập nhật danh sách trước
                    khi xuất.
                  </p>
                )}
                <p role="status">{message}</p>
              </div>
              {!query.isPlaceholderData && (
                <>
                  {data.items.length ? (
                    <GradeTable
                      key={JSON.stringify([page, filters])}
                      rows={data.items}
                      assignmentId={assignmentId}
                      gradebookPath={back + '/results'}
                    />
                  ) : (
                    <StudyEmpty
                      icon={SearchX}
                      title={
                        page
                          ? 'Trang này không còn kết quả'
                          : filtered
                            ? 'Chưa có người học phù hợp bộ lọc.'
                            : 'Chưa có người nhận còn hiệu lực'
                      }
                    >
                      {page > 0 ? (
                        <button
                          className="button button-secondary"
                          onClick={() => changePage(0)}
                        >
                          Về trang đầu
                        </button>
                      ) : (
                        !filtered && <Link to={back}>Xem bài được giao</Link>
                      )}
                    </StudyEmpty>
                  )}
                  <Pager
                    page={page}
                    setPage={changePage}
                    count={data.filtered_count - page * pageSize}
                    limit={pageSize + 1}
                  />
                </>
              )}
              <p className="grade-note">
                <Info size={17} />
                Bảng lấy điểm cao nhất của mỗi người. Nếu bằng điểm, ưu tiên
                lượt kết thúc sớm hơn. Dấu “—” nghĩa là chưa có dữ liệu.
              </p>
            </section>
          </>
        )}
      </QueryState>
    </>
  )
}

export default function AssignmentResultsPage() {
  const { id, assignmentId } = useParams()
  const { profile } = useAuth()
  const detail = useClassroomQuery('get_assignment_detail', {
    p_assignment_id: assignmentId,
  })
  const back = `/classes/${id}/assignments/${assignmentId}`
  return (
    <section className="room-page gradebook">
      {detail.isError && (
        <Link className="reset-link" to={back}>
          <ArrowLeft size={17} />
          Bài được giao
        </Link>
      )}
      <QueryState query={detail}>
        {(data) =>
          data.is_teacher && data.class_id === id ? (
            <Gradebook
              key={profile.id + assignmentId}
              userId={profile.id}
              detail={data}
              assignmentId={assignmentId}
              back={back}
            />
          ) : (
            <>
              <Link className="reset-link" to={`/classes/${id}`}>
                <ArrowLeft size={17} />
                Về lớp học
              </Link>
              <p className="room-note" role="alert">
                Bạn không có quyền xem bảng điểm của lớp này.
              </p>
            </>
          )
        }
      </QueryState>
    </section>
  )
}
