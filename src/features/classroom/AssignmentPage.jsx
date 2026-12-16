import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  ChartColumn,
  ChevronDown,
  CirclePlay,
  ClipboardList,
  FileStack,
  History,
  Info,
  Lightbulb,
  LockKeyhole,
  School,
  UserPlus,
  XCircle,
} from 'lucide-react'
import { useClassroomQuery, useClassroomAction } from './useClassroom'
import { useAuth } from '../auth/authContext'
import { QueryState, Pager } from '../community/QueryState'
import { RankingBoard } from '../community/RankingBoard'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { startRequestId, clearStartRequest } from '../exam/startRequest'
import { QuizMetrics, Schedule } from '../catalog/QuizMetrics'
import { Recipients, RoomToolbar } from './ClassroomUI'

function OwnAttempts({ assignmentId }) {
  const [page, setPage] = useState(0)
  const query = useClassroomQuery('get_assignment_attempts', {
    p_assignment_id: assignmentId,
    p_offset: page * 24,
    p_limit: 25,
  })
  return (
    <section className="study-panel room-history">
      <h2>
        <History />
        Lượt làm của tôi
      </h2>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.items.length && <p>Bạn chưa bắt đầu bài này.</p>}
            {data.items.slice(0, 24).map((a) => {
              const ongoing = a.status === 'in_progress'
              return (
                <article key={a.attempt_id}>
                  <span
                    className="study-icon"
                    data-tone={ongoing ? 'orange' : 'green'}
                  >
                    {ongoing ? <CirclePlay /> : <ClipboardList />}
                  </span>
                  <div>
                    <strong>
                      {a.score_10 == null
                        ? ongoing
                          ? 'Đang làm'
                          : 'Chưa chốt điểm'
                        : `${a.score_10}/10`}
                    </strong>
                    <p>
                      Bắt đầu <Schedule value={a.started_at} />
                    </p>
                  </div>
                  <Link
                    to={`/attempt/${a.attempt_id}${ongoing ? '' : '/result'}`}
                  >
                    {ongoing ? 'Tiếp tục làm bài' : 'Xem kết quả'}
                    <ArrowRight size={16} />
                  </Link>
                </article>
              )
            })}
            <Pager
              page={page}
              setPage={setPage}
              count={data.items.length}
              limit={25}
            />
          </>
        )}
      </QueryState>
    </section>
  )
}

function AddRecipients({ classId, assignmentId }) {
  const [open, setOpen] = useState(false)
  const query = useClassroomQuery(
    'get_class_detail',
    { p_class_id: classId },
    open,
  )
  const [ids, setIds] = useState([])
  const action = useClassroomAction()
  return (
    <details
      className="room-recipients"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <UserPlus size={17} />
        Thêm người nhận
        <ChevronDown size={16} />
      </summary>
      <p>
        Chọn thành viên mới hoặc vừa được khôi phục. Giao lại không thay đổi
        lịch, phiên bản hay số lượt đã dùng.
      </p>
      <QueryState query={query}>
        {(data) => (
          <form
            className="room-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const r = await action.run('add_assignment_members', {
                p_assignment_id: assignmentId,
                p_member_ids: ids,
              })
              if (r.ok) setIds([])
            }}
          >
            <Recipients
              legend="Người nhận bổ sung"
              roster={data.roster}
              selected={ids}
              onChange={setIds}
              disabled={action.busy}
            />
            <button className="button" disabled={action.busy || !ids.length}>
              Thêm người đã chọn
            </button>
          </form>
        )}
      </QueryState>
      <p role="status">{action.message}</p>
    </details>
  )
}

function AssignmentSchedule({ data }) {
  return (
    <section className="study-panel room-schedule">
      <h2>
        <CalendarClock />
        Lịch làm bài
      </h2>
      <dl>
        <div>
          <dt>Mở bài trong lớp</dt>
          <dd>
            <Schedule
              value={data.assignment_opens_at}
              fallback="Ngay khi giao"
            />
          </dd>
        </div>
        <div>
          <dt>Hạn nộp trong lớp</dt>
          <dd>
            <Schedule value={data.assignment_closes_at} />
          </dd>
        </div>
        {data.opens_at && (
          <div>
            <dt>Giờ mở đề chung</dt>
            <dd>
              <Schedule value={data.opens_at} />
            </dd>
          </div>
        )}
        <div>
          <dt>Giờ đóng đề chung</dt>
          <dd>
            <Schedule value={data.closes_at} fallback="Không đặt" />
          </dd>
        </div>
      </dl>
      <p className="room-tip">
        <Info size={17} />
        Lượt làm kết thúc khi hết thời lượng, đến hạn nộp trong lớp hoặc đến giờ
        đóng đề chung, tùy mốc nào đến trước.
      </p>
      <div className="room-review">
        <Lightbulb size={19} />
        <div>
          <strong>Đáp án và lời giải</strong>
          <p>
            {data.review_policy === 'immediate'
              ? 'Bạn có thể xem sau khi nộp bài.'
              : data.review_policy === 'after_close'
                ? 'Công bố sau giờ đóng đề chung, kể cả khi lớp hết hạn nộp sớm hơn.'
                : 'Chỉ hiển thị điểm tổng.'}
          </p>
        </div>
      </div>
    </section>
  )
}

const blocked = {
  ATTEMPT_LIMIT_REACHED: 'Đã hết lượt làm.',
  QUIZ_NOT_OPEN: 'Chưa đến giờ mở bài.',
  ASSIGNMENT_CLOSED: 'Bài tập đã đóng.',
  QUIZ_NOT_PUBLISHED: 'Đề thi chưa được xuất bản.',
  INVALID_SUBJECT: 'Môn học hiện không khả dụng.',
}
function LearnerActions({ data, busy, start }) {
  const resume = Boolean(data.resumable_attempt_id)
  const status = data.attempt_available
    ? resume
      ? 'Đang làm bài'
      : 'Sẵn sàng làm bài'
    : 'Chưa thể làm bài'
  return (
    <section className="study-panel room-access">
      <h2>
        {data.attempt_available ? <CirclePlay /> : <LockKeyhole />}
        {status}
      </h2>
      <dl>
        <div>
          <dt>Số lượt còn lại</dt>
          <dd>{data.remaining_attempts ?? 'Không giới hạn'}</dd>
        </div>
        <div>
          <dt>Hạn nộp</dt>
          <dd>
            <Schedule value={data.assignment_closes_at} />
          </dd>
        </div>
      </dl>
      <button
        className="button"
        disabled={busy || !data.attempt_available}
        onClick={start}
      >
        {busy
          ? 'Đang mở bài…'
          : resume
            ? 'Tiếp tục bài được giao'
            : 'Bắt đầu bài được giao'}{' '}
        <ArrowRight size={18} />
      </button>
      <p>
        {data.attempt_available
          ? resume
            ? 'Tiếp tục lượt hiện tại mà không mất thêm lượt.'
            : 'Lượt làm trong lớp được tính riêng với lượt tự luyện.'
          : blocked[data.start_error] || 'Hiện không thể mở lượt mới.'}
      </p>
    </section>
  )
}

function Assignment({ id, assignmentId }) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [confirm, setConfirm] = useState(false)
  const query = useClassroomQuery('get_assignment_detail', {
    p_assignment_id: assignmentId,
  })
  const action = useClassroomAction()
  async function start(data) {
    if (data.resumable_attempt_id) {
      navigate(`/attempt/${data.resumable_attempt_id}`)
      return
    }
    const r = await action.run('start_attempt', {
      p_quiz_id: data.id,
      p_assignment_id: assignmentId,
      p_client_request_id: startRequestId(profile.id, data.id, assignmentId),
    })
    if (r.ok) {
      clearStartRequest(profile.id, data.id, assignmentId)
      navigate(
        `/attempt/${r.data.attempt_id}${r.data.status === 'in_progress' ? '' : '/result'}`,
      )
    }
  }
  return (
    <section className="room-page assignment-page">
      <RoomToolbar
        to={`/classes/${id}`}
        label="Về lớp học"
        busy={query.isFetching || action.busy}
        refresh={() => {
          query.refetch()
          client.invalidateQueries({
            queryKey: [
              'classroom',
              profile.id,
              'get_assignment_attempts',
              { p_assignment_id: assignmentId },
            ],
          })
        }}
      />
      <QueryState query={query}>
        {(data) => {
          if (data.class_id !== id)
            return <p role="alert">Bài không thuộc lớp này.</p>
          const archived = data.class_status === 'archived'
          const cancelled = data.assignment_status === 'cancelled'
          return (
            <>
              <header className="quiz-cover">
                <div>
                  <div className="quiz-subject">
                    <span>
                      <School size={17} />
                      {data.class_name}
                    </span>
                  </div>
                  <h1>{data.assignment_title}</h1>
                  <div className="quiz-byline">
                    <span>
                      <BookOpen size={16} />
                      {data.title}
                    </span>
                    <span>
                      <FileStack size={16} />
                      Phiên bản {data.version_no}
                    </span>
                    {data.mode && (
                      <span>
                        {data.mode === 'exam'
                          ? 'Thi có thời gian'
                          : 'Luyện tập'}
                      </span>
                    )}
                  </div>
                </div>
              </header>
              {(archived || cancelled) && (
                <p className="room-note">
                  {cancelled ? 'Bài đã hủy.' : 'Lớp đã lưu trữ.'} Không mở lượt
                  mới. Lượt đã bắt đầu hợp lệ vẫn được hoàn thành đến hạn cũ.
                </p>
              )}
              <QuizMetrics quiz={data} />
              <div className="room-columns">
                <AssignmentSchedule data={data} />
                <div className="room-sidebar">
                  {data.is_teacher ? (
                    <section className="study-panel room-access">
                      <h2>
                        <CalendarCheck />
                        Quản lý bài tập
                      </h2>
                      <p>
                        Theo dõi lượt làm và kết quả của từng người trong lớp.
                      </p>
                      <Link
                        className="button"
                        to={`/classes/${id}/assignments/${assignmentId}/results`}
                      >
                        <ChartColumn size={18} />
                        Bảng điểm và xuất Excel
                      </Link>
                      {data.assignment_status === 'active' && (
                        <>
                          {!archived && (
                            <AddRecipients
                              classId={id}
                              assignmentId={assignmentId}
                            />
                          )}
                          <button
                            className="room-danger"
                            disabled={action.busy}
                            onClick={() => setConfirm(true)}
                          >
                            <XCircle size={16} />
                            Hủy bài được giao
                          </button>
                        </>
                      )}
                    </section>
                  ) : (
                    <LearnerActions
                      data={data}
                      busy={action.busy}
                      start={() => start(data)}
                    />
                  )}
                  {!confirm && <p role="status">{action.message}</p>}
                </div>
              </div>
              {data.description && (
                <section className="study-panel room-description">
                  <h2>
                    <BookOpen />
                    Mô tả đề thi
                  </h2>
                  <p className="plain-text">{data.description}</p>
                </section>
              )}
              {!data.is_teacher && <OwnAttempts assignmentId={assignmentId} />}
              <RankingBoard quizId={data.id} assignmentId={assignmentId} />
            </>
          )
        }}
      </QueryState>
      <ConfirmDialog
        open={confirm}
        busy={action.busy}
        title="Hủy bài được giao?"
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          const r = await action.run('cancel_assignment', {
            p_assignment_id: assignmentId,
          })
          if (r.ok) setConfirm(false)
        }}
      >
        <p>
          Ngừng mở lượt mới và giữ kết quả cũ. Người đã bắt đầu vẫn có thể hoàn
          thành đến hạn ban đầu.
        </p>
        <p role="status">{action.message}</p>
      </ConfirmDialog>
    </section>
  )
}
export default function AssignmentPage() {
  const { id, assignmentId } = useParams()
  return <Assignment key={assignmentId} id={id} assignmentId={assignmentId} />
}
