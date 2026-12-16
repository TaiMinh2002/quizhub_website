import { StudyHeader, StudyEmpty } from '../../components/layout/StudyUI'
import { ArrowRight, KeyRound, School, UsersRound } from 'lucide-react'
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
      <StudyHeader
        art="classes"
        title="Lớp học"
        description="Tham gia lớp bằng mã giáo viên cung cấp và theo dõi bài tập được giao."
      />
      <form
        className="study-panel join-class"
        onSubmit={async (e) => {
          e.preventDefault()
          const r = await action.run('join_class', { p_code: code })
          if (r.ok) navigate(`/classes/${r.data.class_id}`)
        }}
      >
        <span className="study-icon">
          <KeyRound />
        </span>
        <label>
          Mã lớp
          <input
            placeholder="Nhập mã lớp của bạn"
            autoComplete="off"
            required
            maxLength={100}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        <button className="button" disabled={action.busy}>
          Tham gia lớp <ArrowRight size={17} />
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
      <h2 className="study-subheading">Lớp của bạn</h2>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.length && (
              <StudyEmpty icon={School} title="Chưa có lớp học">
                <p>
                  Khi tham gia lớp, bạn có thể mở lớp từ đây để xem bài tập.
                </p>
              </StudyEmpty>
            )}
            <div className="study-cards">
              {data.map((c) => (
                <article className="study-panel class-tile" key={c.id}>
                  <div className="panel-head">
                    <span className="study-icon">
                      <UsersRound />
                    </span>
                    <span
                      className="study-tag"
                      data-tone={c.status === 'archived' ? 'orange' : 'green'}
                    >
                      {c.status === 'archived'
                        ? 'Đã lưu trữ'
                        : 'Đang hoạt động'}
                    </span>
                  </div>
                  <h2>
                    <Link to={`/classes/${c.id}`}>{c.name}</Link>
                  </h2>
                  <p>
                    {c.is_teacher
                      ? 'Lớp tôi quản lý'
                      : `Giáo viên: ${c.teacher_name}`}
                  </p>
                  <p>{c.description}</p>
                </article>
              ))}
            </div>
            <Pager page={page} setPage={setPage} count={data.length} />
          </>
        )}
      </QueryState>
    </section>
  )
}
