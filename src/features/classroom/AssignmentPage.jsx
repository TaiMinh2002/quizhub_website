import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useClassroomQuery, useClassroomAction } from './useClassroom'
import { useAuth } from '../auth/authContext'
import { QueryState, Pager } from '../community/QueryState'
import { useCommunityQuery } from '../community/useCommunity'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { startRequestId, clearStartRequest } from '../exam/startRequest'
function AssignmentBoard({ quizId, assignmentId }) {
  const [page, setPage] = useState(0),
    query = useCommunityQuery('get_leaderboard', {
      p_quiz_id: quizId,
      p_assignment_id: assignmentId,
      p_offset: page * 24,
      p_limit: 24,
    })
  return (
    <section>
      <h2>Xếp hạng trong bài được giao</h2>
      <p>
        Chỉ người nhận còn hiệu lực và opt-in; không trộn lượt tự luyện. Đề
        thi/after_close chờ giờ đóng chung của version.
      </p>
      <QueryState query={query}>
        {(data) =>
          data.available ? (
            <>
              <ol start={page * 24 + 1}>
                {data.items.map((r) => (
                  <li key={r.rank}>
                    {r.display_name}: {r.score_10}/10 · {r.duration_seconds}{' '}
                    giây
                  </li>
                ))}
              </ol>
              {!data.items.length && <p>Chưa có kết quả tham gia xếp hạng.</p>}
              <Pager page={page} setPage={setPage} count={data.items.length} />
            </>
          ) : (
            <p>
              {data.reason === 'LEADERBOARD_NOT_RELEASED'
                ? 'Chưa đến giờ công bố xếp hạng.'
                : 'Chưa bật xếp hạng cho version này.'}
            </p>
          )
        }
      </QueryState>
    </section>
  )
}
function OwnAttempts({ assignmentId }) {
  const [page, setPage] = useState(0),
    query = useClassroomQuery('get_assignment_attempts', {
      p_assignment_id: assignmentId,
      p_offset: page * 24,
      p_limit: 24,
    })
  return (
    <section>
      <h2>Lượt làm của tôi</h2>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.items.length && <p>Bạn chưa bắt đầu bài này.</p>}
            {data.items.map((a) => (
              <article key={a.attempt_id} className="list-card">
                <Link
                  to={`/attempt/${a.attempt_id}${a.status === 'in_progress' ? '' : '/result'}`}
                >
                  {a.status === 'in_progress'
                    ? 'Tiếp tục làm bài'
                    : 'Xem kết quả'}
                </Link>
                <p>
                  {a.score_10 == null ? 'Chưa chốt điểm' : `${a.score_10}/10`} ·{' '}
                  {new Date(a.started_at).toLocaleString('vi-VN')}
                </p>
              </article>
            ))}
            <Pager page={page} setPage={setPage} count={data.items.length} />
          </>
        )}
      </QueryState>
    </section>
  )
}
function AddRecipients({ classId, assignmentId }) {
  const query = useClassroomQuery('get_class_detail', { p_class_id: classId }),
    [ids, setIds] = useState([]),
    action = useClassroomAction()
  return (
    <details className="list-card">
      <summary>Thêm người nhận</summary>
      <p>
        Thêm rõ ràng cho thành viên mới hoặc đã được khôi phục; không đổi
        version, lịch hay số lượt đã dùng. Chọn lại người đã được giao không tạo
        bản sao.
      </p>
      <QueryState query={query}>
        {(data) => (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const r = await action.run('add_assignment_members', {
                p_assignment_id: assignmentId,
                p_member_ids: ids,
              })
              if (r.ok) setIds([])
            }}
          >
            <fieldset disabled={action.busy}>
              <legend>Người nhận bổ sung</legend>
              {data.roster
                .filter(
                  (m) => m.status === 'active' && m.account_status === 'active',
                )
                .map((m) => (
                  <label className="checkbox-label" key={m.user_id}>
                    <input
                      type="checkbox"
                      checked={ids.includes(m.user_id)}
                      onChange={(e) =>
                        setIds(
                          e.target.checked
                            ? [...ids, m.user_id]
                            : ids.filter((id) => id !== m.user_id),
                        )
                      }
                    />
                    {m.display_name}
                  </label>
                ))}
            </fieldset>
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
export default function AssignmentPage() {
  const { id, assignmentId } = useParams(),
    { profile } = useAuth(),
    navigate = useNavigate(),
    [confirm, setConfirm] = useState(false)
  const query = useClassroomQuery('get_assignment_detail', {
      p_assignment_id: assignmentId,
    }),
    action = useClassroomAction()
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
    <section>
      <Link to={`/classes/${id}`}>← Lớp học</Link>
      <QueryState query={query}>
        {(data) =>
          data.class_id !== id ? (
            <p role="alert">Bài không thuộc lớp này.</p>
          ) : (
            <>
              <h1>{data.assignment_title}</h1>
              <p>
                {data.title} · Version {data.version_no} · {data.class_name}
              </p>
              <p>{data.description}</p>
              <dl className="quiz-facts">
                <div>
                  <dt>Số câu</dt>
                  <dd>{data.question_count}</dd>
                </div>
                <div>
                  <dt>Thời lượng</dt>
                  <dd>
                    {data.duration_seconds
                      ? `${data.duration_seconds} giây`
                      : 'Không giới hạn riêng'}
                  </dd>
                </div>
                <div>
                  <dt>Đóng bài lớp</dt>
                  <dd>
                    {new Date(data.assignment_closes_at).toLocaleString(
                      'vi-VN',
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Đóng version</dt>
                  <dd>
                    {data.closes_at
                      ? new Date(data.closes_at).toLocaleString('vi-VN')
                      : 'Không đặt'}
                  </dd>
                </div>
                <div>
                  <dt>Lời giải</dt>
                  <dd>
                    {
                      {
                        immediate: 'Sau nộp',
                        after_close: 'Sau giờ đóng chung của version',
                        score_only: 'Chỉ điểm tổng',
                      }[data.review_policy]
                    }
                  </dd>
                </div>
              </dl>
              <p>
                Deadline lấy mốc sớm nhất giữa thời lượng, giờ đóng version và
                giờ đóng bài lớp. Bài lớp đóng sớm không mở lời giải sớm.
              </p>
              {data.is_teacher ? (
                <>
                  <Link
                    className="button"
                    to={`/classes/${id}/assignments/${assignmentId}/results`}
                  >
                    Bảng điểm và xuất Excel
                  </Link>
                  {data.assignment_status === 'active' && (
                    <>
                      {data.class_status !== 'archived' && (
                        <AddRecipients
                          classId={id}
                          assignmentId={assignmentId}
                        />
                      )}
                      <button
                        className="button button-secondary"
                        disabled={action.busy}
                        onClick={() => setConfirm(true)}
                      >
                        Hủy bài được giao
                      </button>
                    </>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Số lượt còn lại:{' '}
                    {data.remaining_attempts ?? 'Không giới hạn'}
                  </p>
                  <button
                    className="button"
                    disabled={action.busy || !data.attempt_available}
                    onClick={() => start(data)}
                  >
                    {data.resumable_attempt_id
                      ? 'Tiếp tục bài được giao'
                      : 'Bắt đầu bài được giao'}
                  </button>
                  {data.start_error && (
                    <p>
                      {data.start_error === 'ATTEMPT_LIMIT_REACHED'
                        ? 'Đã hết lượt làm.'
                        : data.start_error === 'QUIZ_NOT_OPEN'
                          ? 'Chưa đến giờ mở bài.'
                          : 'Không thể mở lượt mới; bài đã đóng hoặc quyền đã đổi.'}
                    </p>
                  )}
                  <OwnAttempts assignmentId={assignmentId} />
                </>
              )}
              <p role="status">{action.message}</p>
              <AssignmentBoard quizId={data.id} assignmentId={assignmentId} />
            </>
          )
        }
      </QueryState>
      <ConfirmDialog
        open={confirm}
        title="Hủy bài được giao?"
        onCancel={() => {
          if (!action.busy) setConfirm(false)
        }}
        onConfirm={async () => {
          const r = await action.run('cancel_assignment', {
            p_assignment_id: assignmentId,
          })
          if (r.ok) setConfirm(false)
        }}
      >
        <p>
          Ngừng lượt mới. Người đã bắt đầu hợp lệ vẫn có thể hoàn thành tới
          deadline đã pin; kết quả cũ được giữ.
        </p>
      </ConfirmDialog>
    </section>
  )
}
