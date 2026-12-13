import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useClassroomQuery, useClassroomAction } from './useClassroom'
import { QueryState, Pager } from '../community/QueryState'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { AssignmentForm } from './AssignmentForm'
function ClassSettings({ details, onSave, busy }) {
  const [name, setName] = useState(details.name),
    [description, setDescription] = useState(details.description)
  return (
    <details>
      <summary>Sửa thông tin lớp</summary>
      <form
        className="form-panel"
        onSubmit={(e) => {
          e.preventDefault()
          void onSave(name, description)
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
        <button className="button" disabled={busy}>
          Lưu thông tin lớp
        </button>
      </form>
    </details>
  )
}
export default function ClassPage() {
  const { id } = useParams(),
    [page, setPage] = useState(0),
    [code, setCode] = useState(''),
    [expires, setExpires] = useState(''),
    [confirm, setConfirm] = useState(null)
  const query = useClassroomQuery('get_class_detail', { p_class_id: id }),
    assignments = useClassroomQuery('list_class_assignments', {
      p_class_id: id,
      p_offset: page * 24,
      p_limit: 24,
    }),
    action = useClassroomAction()
  async function confirmAction() {
    const r =
      confirm.kind === 'archive'
        ? await action.run('archive_class', { p_class_id: id })
        : await action.run('set_class_member_status', {
            p_class_id: id,
            p_user_id: confirm.member.user_id,
            p_status: confirm.member.status === 'active' ? 'removed' : 'active',
          })
    if (r.ok) {
      setConfirm(null)
      setCode('')
    }
  }
  return (
    <section>
      <Link to="/classes">← Lớp học</Link>
      <QueryState query={query}>
        {(data) => (
          <>
            <h1>{data.name}</h1>
            <p>{data.description}</p>
            {data.status === 'archived' && (
              <p>
                Lớp đã lưu trữ: không nhận thành viên, bài mới hoặc lượt mới.
                Lượt hợp lệ đã mở vẫn được hoàn thành.
              </p>
            )}
            {data.is_teacher && data.status === 'active' && (
              <>
                <ClassSettings
                  key={data.revision}
                  details={data}
                  busy={action.busy}
                  onSave={(name, description) =>
                    action.run('update_class', {
                      p_class_id: id,
                      p_name: name,
                      p_description: description,
                      p_expected_revision: data.revision,
                    })
                  }
                />
                <details className="list-card">
                  <summary>Mã tham gia lớp</summary>
                  <p>
                    Đổi mã không loại thành viên hiện tại. Mã mới chỉ hiển thị
                    tại đây trong phiên này; không lưu plaintext trên server.
                  </p>
                  <label>
                    Mã hết hạn lúc (tùy chọn, giờ thiết bị)
                    <input
                      type="datetime-local"
                      value={expires}
                      onChange={(e) => setExpires(e.target.value)}
                    />
                  </label>
                  <button
                    className="button button-secondary"
                    disabled={action.busy}
                    onClick={async () => {
                      const r = await action.run('rotate_class_code', {
                        p_class_id: id,
                        p_expires_at: expires
                          ? new Date(expires).toISOString()
                          : null,
                      })
                      if (r.ok) setCode(r.data)
                    }}
                  >
                    Tạo / đổi mã lớp
                  </button>
                  {code && (
                    <label>
                      Mã lớp mới
                      <input readOnly autoComplete="off" value={code} />
                    </label>
                  )}
                </details>
                <button
                  className="button button-secondary"
                  disabled={action.busy}
                  onClick={() => setConfirm({ kind: 'archive' })}
                >
                  Lưu trữ lớp
                </button>
                <AssignmentForm classId={id} roster={data.roster} />
              </>
            )}
            {data.is_teacher && (
              <>
                <h2>Thành viên ({data.roster.length}/50)</h2>
                <p>
                  Khôi phục vào lớp chưa tự giao lại bài đã bị thu hồi; dùng
                  “Thêm người nhận” tại bài được giao.
                </p>
                {!data.roster.length && (
                  <p>Chưa có thành viên. Tạo mã để học sinh tham gia.</p>
                )}
                {data.roster.map((m) => (
                  <article key={m.user_id} className="list-card">
                    <h3>{m.display_name}</h3>
                    <p>
                      {m.status === 'active' ? 'Đang tham gia' : 'Đã loại'} ·
                      Tài khoản{' '}
                      {m.account_status === 'active'
                        ? 'đang hoạt động'
                        : 'đã khóa'}
                    </p>
                    {data.status === 'active' && (
                      <button
                        className="button button-secondary"
                        disabled={action.busy}
                        onClick={() =>
                          setConfirm({ kind: 'member', member: m })
                        }
                      >
                        {m.status === 'active'
                          ? 'Loại khỏi lớp'
                          : 'Khôi phục thành viên'}
                      </button>
                    )}
                  </article>
                ))}
              </>
            )}
            <p role="status">{action.message}</p>
            <h2>Bài được giao</h2>
            <QueryState query={assignments}>
              {(items) => (
                <>
                  {!items.length && <p>Chưa có bài được giao cho bạn.</p>}
                  {items.map((a) => (
                    <article key={a.id} className="list-card">
                      <h3>
                        <Link to={`/classes/${id}/assignments/${a.id}`}>
                          {a.title}
                        </Link>
                      </h3>
                      <p>
                        {a.quiz_title} · Version {a.version_no} ·{' '}
                        {a.status === 'cancelled' ? 'Đã hủy' : 'Đang giao'}
                      </p>
                      <p>
                        Đóng: {new Date(a.closes_at).toLocaleString('vi-VN')}
                      </p>
                      {data.is_teacher && a.summary && (
                        <p>
                          Đã hoàn thành: {a.summary.completed_count}/
                          {a.summary.assigned_count} người · Điểm trung bình:{' '}
                          {a.summary.average_score ?? 'N/A'}. Mở bảng điểm để
                          chốt các lượt hết hạn còn chờ.
                        </p>
                      )}
                      {data.is_teacher && (
                        <Link to={`/classes/${id}/assignments/${a.id}/results`}>
                          Bảng điểm
                        </Link>
                      )}
                    </article>
                  ))}
                  <Pager page={page} setPage={setPage} count={items.length} />
                </>
              )}
            </QueryState>
          </>
        )}
      </QueryState>
      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm?.kind === 'archive'
            ? 'Lưu trữ lớp?'
            : 'Đổi trạng thái thành viên?'
        }
        onCancel={() => {
          if (!action.busy) setConfirm(null)
        }}
        onConfirm={confirmAction}
      >
        <p>
          {confirm?.kind === 'archive'
            ? 'Ngừng join, giao bài và start mới. Lịch sử được giữ.'
            : confirm?.member.status === 'active'
              ? 'Thu hồi các bài được giao, chốt lượt đang mở từ đáp án đã lưu; không nhận đáp án mới.'
              : 'Khôi phục vào lớp; bài đã thu hồi cần thêm người nhận riêng. Lượt đã chốt không mở lại.'}
        </p>
      </ConfirmDialog>
    </section>
  )
}
