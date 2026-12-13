import { useState } from 'react'
import { useCreatorQuery } from '../creator/useCreator'
import { useClassroomAction } from './useClassroom'
import { QueryState } from '../community/QueryState'
export function AssignmentForm({ classId, roster }) {
  const [quiz, setQuiz] = useState(''),
    [version, setVersion] = useState(''),
    [title, setTitle] = useState(''),
    [opens, setOpens] = useState(''),
    [closes, setCloses] = useState(''),
    [all, setAll] = useState(true),
    [members, setMembers] = useState([])
  const [quizPage, setQuizPage] = useState(0)
  const quizzes = useCreatorQuery(
    ['assignment-quizzes', quizPage],
    'list_my_quizzes',
    { p_offset: quizPage * 50, p_limit: 50 },
  )
  const versions = useCreatorQuery(
    ['assignment-versions', quiz],
    'get_creator_analytics',
    { p_quiz_id: quiz },
    Boolean(quiz),
  )
  const action = useClassroomAction()
  return (
    <details className="list-card">
      <summary>Giao bài mới</summary>
      <p>
        Chọn version đã xuất bản của chính bạn. Danh sách người nhận được chụp
        tại thời điểm giao; thành viên mới cần thêm riêng. Version và lịch không
        sửa sau khi giao.
      </p>
      <form
        className="form-panel"
        onSubmit={async (e) => {
          e.preventDefault()
          const r = await action.run('create_assignment', {
            p_class_id: classId,
            p_version_id: version,
            p_title: title,
            p_opens_at: opens ? new Date(opens).toISOString() : null,
            p_closes_at: new Date(closes).toISOString(),
            p_member_ids: all ? null : members,
          })
          if (r.ok) {
            setTitle('')
            setVersion('')
          }
        }}
      >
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
              <div className="hero-actions">
                <button
                  type="button"
                  disabled={!quizPage}
                  onClick={() => setQuizPage(quizPage - 1)}
                >
                  Đề trang trước
                </button>
                <button
                  type="button"
                  disabled={data.length < 50}
                  onClick={() => setQuizPage(quizPage + 1)}
                >
                  Đề trang sau
                </button>
              </div>
            </>
          )}
        </QueryState>
        {quiz && (
          <QueryState query={versions}>
            {(data) => (
              <label>
                Version được pin
                <select
                  required
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                >
                  <option value="">Chọn version</option>
                  {data.versions.map((v) => (
                    <option key={v.version_id} value={v.version_id}>
                      Version {v.version_no} — {v.title}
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
        <label>
          Mở lúc (giờ thiết bị, trống = ngay)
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
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => setAll(e.target.checked)}
          />
          Giao cho toàn bộ thành viên đang hoạt động
        </label>
        {!all && (
          <fieldset>
            <legend>Chọn người nhận</legend>
            {roster
              .filter(
                (m) => m.status === 'active' && m.account_status === 'active',
              )
              .map((m) => (
                <label className="checkbox-label" key={m.user_id}>
                  <input
                    type="checkbox"
                    checked={members.includes(m.user_id)}
                    onChange={(e) =>
                      setMembers(
                        e.target.checked
                          ? [...members, m.user_id]
                          : members.filter((id) => id !== m.user_id),
                      )
                    }
                  />
                  {m.display_name}
                </label>
              ))}
          </fieldset>
        )}
        <button
          className="button"
          disabled={action.busy || !version || (!all && !members.length)}
        >
          Xác nhận giao bài
        </button>
        <p role="status">{action.message}</p>
      </form>
    </details>
  )
}
