import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useClassroomQuery, useClassroomAction } from './useClassroom'
import { QueryState, Pager } from '../community/QueryState'
export default function ClassesPage() {
  const { profile } = useAuth(),
    navigate = useNavigate(),
    [page, setPage] = useState(0),
    [name, setName] = useState(''),
    [description, setDescription] = useState(''),
    [code, setCode] = useState('')
  const query = useClassroomQuery('list_my_classes', {
      p_offset: page * 24,
      p_limit: 24,
    }),
    action = useClassroomAction()
  return (
    <section>
      <h1>Lớp học</h1>
      <p>
        Lớp của bạn và lớp bạn tham gia. Học sinh chỉ thấy bài được giao, không
        xem roster hay điểm của người khác.
      </p>
      <form
        className="form-panel"
        onSubmit={async (e) => {
          e.preventDefault()
          const r = await action.run('join_class', { p_code: code })
          if (r.ok) navigate(`/classes/${r.data.class_id}`)
        }}
      >
        <h2>Tham gia bằng mã lớp</h2>
        <label>
          Mã lớp
          <input
            autoComplete="off"
            required
            maxLength={100}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        <button className="button" disabled={action.busy}>
          Tham gia lớp
        </button>
      </form>
      {profile.role === 'teacher' && (
        <details className="list-card">
          <summary>Tạo lớp mới</summary>
          <form
            className="form-panel"
            onSubmit={async (e) => {
              e.preventDefault()
              const r = await action.run('create_class', {
                p_name: name,
                p_description: description,
              })
              if (r.ok) navigate(`/classes/${r.data}`)
            }}
          >
            <label>
              Tên lớp
              <input
                required
                minLength={2}
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Mô tả
              <textarea
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <button className="button" disabled={action.busy}>
              Tạo lớp
            </button>
          </form>
        </details>
      )}
      <p role="status">{action.message}</p>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.length && <p>Chưa có lớp học.</p>}
            {data.map((c) => (
              <article className="list-card" key={c.id}>
                <h2>
                  <Link to={`/classes/${c.id}`}>{c.name}</Link>
                </h2>
                <p>
                  {c.is_teacher
                    ? 'Lớp tôi quản lý'
                    : `Giáo viên: ${c.teacher_name}`}{' '}
                  · {c.status === 'archived' ? 'Đã lưu trữ' : 'Đang hoạt động'}
                </p>
                <p>{c.description}</p>
              </article>
            ))}
            <Pager page={page} setPage={setPage} count={data.length} />
          </>
        )}
      </QueryState>
    </section>
  )
}
