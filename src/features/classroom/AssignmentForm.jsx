import { useState } from 'react'
import { useCreatorQuery } from '../creator/useCreator'
import { useClassroomAction } from './useClassroom'
import { QueryState } from '../community/QueryState'
import { Recipients } from './ClassroomUI'
export function AssignmentForm({
  classId,
  roster,
  open,
  fixedVersion,
  onAssigned,
}) {
  const [quiz, setQuiz] = useState(''),
    [version, setVersion] = useState(''),
    [title, setTitle] = useState(fixedVersion?.title ?? ''),
    [opens, setOpens] = useState(''),
    [closes, setCloses] = useState(''),
    [all, setAll] = useState(true),
    [members, setMembers] = useState([])
  const [quizPage, setQuizPage] = useState(0)
  const quizzes = useCreatorQuery(
    ['assignment-quizzes', quizPage],
    'list_my_quizzes',
    { p_offset: quizPage * 50, p_limit: 50 },
    open && !fixedVersion,
  )
  const versions = useCreatorQuery(
    ['assignment-versions', quiz],
    'get_creator_analytics',
    { p_quiz_id: quiz },
    open && !fixedVersion && Boolean(quiz),
  )
  const action = useClassroomAction()
  const selectedVersion = fixedVersion?.version_id ?? version
  const eligible = roster.filter(
    (member) =>
      member.status === 'active' && member.account_status === 'active',
  )
  return (
    <form
      className="room-form"
      onSubmit={async (e) => {
        e.preventDefault()
        const r = await action.run('create_assignment', {
          p_class_id: classId,
          p_version_id: selectedVersion,
          p_title: title,
          p_opens_at: opens ? new Date(opens).toISOString() : null,
          p_closes_at: new Date(closes).toISOString(),
          p_member_ids: all ? null : members,
        })
        if (r.ok) {
          setTitle(fixedVersion?.title ?? '')
          setVersion('')
          onAssigned?.(r.data)
        }
      }}
    >
      {fixedVersion ? (
        <p>
          Phiên bản {fixedVersion.version_no} · {fixedVersion.title}
        </p>
      ) : (
        <p>
          Chọn một phiên bản đã xuất bản. Sau khi giao, phiên bản và lịch làm
          bài được cố định. Hãy thêm người nhận riêng cho thành viên mới.
        </p>
      )}
      {!fixedVersion && (
        <QueryState query={quizzes}>
          {(data) => (
            <>
              <label>
                Đề của tôi
                <select
                  value={quiz}
                  onChange={(e) => {
                    setQuiz(e.target.value)
                    setVersion('')
                  }}
                >
                  <option value="">Chọn đề đã xuất bản</option>
                  {data
                    .filter((q) => q.lifecycle === 'published')
                    .map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.title}
                      </option>
                    ))}
                </select>
              </label>
              {(quizPage > 0 || data.length === 50) && (
                <div className="study-actions">
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={!quizPage}
                    onClick={() => {
                      setQuizPage(quizPage - 1)
                      setQuiz('')
                      setVersion('')
                    }}
                  >
                    Đề trang trước
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={data.length < 50}
                    onClick={() => {
                      setQuizPage(quizPage + 1)
                      setQuiz('')
                      setVersion('')
                    }}
                  >
                    Đề trang sau
                  </button>
                </div>
              )}
            </>
          )}
        </QueryState>
      )}
      {!fixedVersion && quiz && (
        <QueryState query={versions}>
          {(data) => (
            <label>
              Phiên bản đề thi
              <select
                required
                value={version}
                onChange={(e) => setVersion(e.target.value)}
              >
                <option value="">Chọn phiên bản</option>
                {data.versions.map((v) => (
                  <option key={v.version_id} value={v.version_id}>
                    Phiên bản {v.version_no} — {v.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </QueryState>
      )}
      <label>
        Tên bài được giao
        <input
          required
          minLength={2}
          maxLength={150}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <div className="room-dates">
        <label>
          Mở lúc (để trống nếu giao ngay)
          <input
            type="datetime-local"
            value={opens}
            onChange={(e) => setOpens(e.target.value)}
          />
        </label>
        <label>
          Đóng lúc (giờ thiết bị)
          <input
            required
            type="datetime-local"
            value={closes}
            min={opens || undefined}
            onChange={(e) => setCloses(e.target.value)}
          />
        </label>
      </div>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={all}
          onChange={(e) => setAll(e.target.checked)}
          disabled={action.busy || !eligible.length}
        />
        Giao cho toàn bộ thành viên đang hoạt động
      </label>
      {!eligible.length && <p>Chưa có thành viên đủ điều kiện nhận bài.</p>}
      {!all && eligible.length > 0 && (
        <Recipients
          legend="Chọn người nhận"
          roster={roster}
          selected={members}
          onChange={setMembers}
          disabled={action.busy}
        />
      )}
      <button
        className="button"
        disabled={
          action.busy ||
          !selectedVersion ||
          !eligible.length ||
          (!all && !eligible.some((member) => members.includes(member.user_id)))
        }
      >
        Xác nhận giao bài
      </button>
      <p role="status">{action.message}</p>
    </form>
  )
}
