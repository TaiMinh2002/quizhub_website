import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarClock,
  ChartColumn,
  ChevronRight,
  ClipboardList,
  FileText,
  NotebookPen,
  SearchX,
} from 'lucide-react'
import { StudyEmpty } from '../../components/layout/StudyUI'
import { Schedule } from '../catalog/QuizMetrics'
import { Pager } from '../community/QueryState'
import { RoomSearch } from './ClassroomUI'

const pageSize = 12

function AssignmentCard({ item, classroom }) {
  const path = `/classes/${classroom.id}/assignments/${item.id}`
  const cancelled = item.status === 'cancelled'
  const summary = classroom.is_teacher && item.summary
  return (
    <article className="study-panel homework-card">
      <span className="study-icon" data-tone={cancelled ? 'orange' : undefined}>
        <FileText size={22} />
      </span>
      <div className="homework-name">
        <h3>
          <Link to={path}>
            {item.title}
            <ChevronRight size={19} />
          </Link>
        </h3>
        <p>
          {item.quiz_title} · Phiên bản {item.version_no}
        </p>
      </div>
      <div className="homework-due">
        {cancelled ? (
          <span className="study-tag" data-tone="orange">
            Đã hủy
          </span>
        ) : (
          <>
            <span>
              <CalendarClock size={16} /> Hạn nộp
            </span>
            <Schedule value={item.closes_at} />
          </>
        )}
      </div>
      {classroom.is_teacher && (
        <div className="homework-grades">
          {summary && (
            <>
              <div>
                <span>
                  Đã hoàn thành{' '}
                  <strong>
                    {summary.completed_count}/{summary.assigned_count}
                  </strong>
                </span>
                {summary.assigned_count > 0 && (
                  <progress
                    aria-label="Số người hoàn thành"
                    value={summary.completed_count}
                    max={summary.assigned_count}
                  />
                )}
              </div>
              <span>
                Điểm trung bình <strong>{summary.average_score ?? '—'}</strong>
              </span>
            </>
          )}
          <Link to={path + '/results'}>
            <ChartColumn size={17} /> Bảng điểm
          </Link>
        </div>
      )}
    </article>
  )
}

export function ClassAssignments({ items, classroom }) {
  const list = useRef(null)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(0)
  const term = search.trim().toLocaleLowerCase('vi')
  const matches = items.filter((item) =>
    [item.title, item.quiz_title].some((text) =>
      text.toLocaleLowerCase('vi').includes(term),
    ),
  )
  if (sort === 'deadline')
    matches.sort(
      (a, b) =>
        Number(a.status === 'cancelled') - Number(b.status === 'cancelled') ||
        Date.parse(a.closes_at) - Date.parse(b.closes_at),
    )
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(matches.length / pageSize) - 1),
  )
  const offset = current * pageSize
  return (
    <section
      ref={list}
      tabIndex={-1}
      className="room-section"
      aria-label="Danh sách bài được giao"
    >
      <div className="room-section-head">
        <h2 className="study-subheading">
          <ClipboardList size={22} />
          Bài được giao <span className="study-tag">{matches.length}</span>
        </h2>
        {items.length > 1 && (
          <div className="room-filters">
            <RoomSearch
              label="Tìm bài tập"
              value={search}
              onChange={(value) => {
                setSearch(value)
                setPage(0)
              }}
            />
            <select
              aria-label="Sắp xếp bài tập"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value)
                setPage(0)
              }}
            >
              <option value="newest">Mới giao nhất</option>
              <option value="deadline">Hạn nộp tăng dần</option>
            </select>
          </div>
        )}
      </div>
      {!items.length ? (
        <StudyEmpty icon={NotebookPen} title="Chưa có bài được giao">
          <p>
            {classroom.status === 'archived'
              ? 'Lớp đã được lưu trữ.'
              : classroom.is_teacher
                ? 'Chọn “Giao bài mới” để gửi đề thi cho các thành viên trong lớp.'
                : 'Bài tập sẽ xuất hiện ở đây khi giáo viên giao bài cho bạn.'}
          </p>
        </StudyEmpty>
      ) : !matches.length ? (
        <StudyEmpty icon={SearchX} title="Không tìm thấy bài tập">
          <button
            className="button button-secondary"
            onClick={() => setSearch('')}
          >
            Xóa tìm kiếm
          </button>
        </StudyEmpty>
      ) : (
        <>
          {matches.slice(offset, offset + pageSize).map((item) => (
            <AssignmentCard key={item.id} item={item} classroom={classroom} />
          ))}
          <Pager
            page={current}
            setPage={(next) => {
              setPage(next)
              list.current.focus({ preventScroll: true })
              list.current.scrollIntoView()
            }}
            count={matches.length - offset}
            limit={pageSize + 1}
          />
          {classroom.is_teacher && (
            <p className="room-muted">
              Mở bảng điểm để chốt các lượt đã hết hạn còn chờ xử lý.
            </p>
          )}
        </>
      )}
    </section>
  )
}
