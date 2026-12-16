import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { Pager, QueryState } from '../community/QueryState'
import { useCreatorQuery } from '../creator/useCreator'
import { AssignmentForm } from './AssignmentForm'
import { useClassroomQuery } from './useClassroom'

const classPageSize = 50

function AssignToClass({ quizId, versionId, onAssigned }) {
  const [classId, setClassId] = useState('')
  const [page, setPage] = useState(0)
  const classes = useClassroomQuery('list_my_classes', {
    p_offset: page * classPageSize,
    p_limit: classPageSize,
  })
  const classroom = useClassroomQuery(
    'get_class_detail',
    { p_class_id: classId },
    Boolean(classId),
  )
  const versions = useCreatorQuery(
    ['assignment-published-version', quizId, versionId],
    'get_creator_analytics',
    { p_quiz_id: quizId, p_version_id: versionId ?? null },
  )

  return (
    <>
      <QueryState query={classes}>
        {(data) => {
          const own = data.filter(
            (entry) => entry.is_teacher && entry.status === 'active',
          )
          return (
            <>
              {own.length > 0 ? (
                <label>
                  Lớp nhận bài
                  <select
                    value={classId}
                    onChange={(event) => setClassId(event.target.value)}
                  >
                    <option value="">Chọn lớp</option>
                    {own.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p>
                  Trang này chưa có lớp đang hoạt động do bạn quản lý.{' '}
                  <Link to="/classes">Mở Lớp học</Link>
                </p>
              )}
              <Pager
                page={page}
                count={data.length}
                limit={classPageSize}
                setPage={(next) => {
                  setClassId('')
                  setPage(next)
                }}
              />
            </>
          )
        }}
      </QueryState>
      {classId && (
        <QueryState query={classroom}>
          {(data) =>
            data.is_teacher && data.status === 'active' ? (
              <QueryState query={versions}>
                {({ versions: available }) => {
                  const version = available.find((entry) =>
                    versionId
                      ? entry.version_id === versionId
                      : entry.version_no === 1,
                  )
                  return version ? (
                    <AssignmentForm
                      key={data.id + version.version_id}
                      classId={data.id}
                      roster={data.roster}
                      fixedVersion={version}
                      open
                      onAssigned={(id) =>
                        onAssigned({
                          id,
                          path: `/classes/${data.id}/assignments/${id}`,
                          name: data.name,
                        })
                      }
                    />
                  ) : (
                    <p role="alert">
                      Không tìm thấy phiên bản đã xuất bản để giao.
                    </p>
                  )
                }}
              </QueryState>
            ) : (
              <p role="alert">Lớp này hiện không nhận bài mới.</p>
            )
          }
        </QueryState>
      )}
    </>
  )
}

export function PublishedQuizAssignment({ quizId, versionId }) {
  const { profile } = useAuth()
  const [open, setOpen] = useState(false)
  const [assigned, setAssigned] = useState([])
  const panelId = useId()
  if (profile?.role !== 'teacher' || profile.status !== 'active') return null

  return (
    <section className="quick-assignment">
      <button
        type="button"
        className="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        Giao cho lớp
      </button>
      {assigned.map(({ id, path, name }) => (
        <div className="room-note" key={id}>
          <p role="status">Đã giao bài cho {name}.</p>
          <div className="hero-actions">
            <Link to={path}>Mở bài đã giao</Link>
            <Link className="button button-secondary" to={path + '/results'}>
              Xem bảng điểm · {name}
            </Link>
          </div>
        </div>
      ))}
      <div id={panelId} hidden={!open} className="quick-assignment-panel">
        {open && (
          <AssignToClass
            quizId={quizId}
            versionId={versionId}
            onAssigned={(result) =>
              setAssigned((previous) => [result, ...previous])
            }
          />
        )}
      </div>
    </section>
  )
}
