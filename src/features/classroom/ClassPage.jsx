import { useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  Archive,
  Check,
  Copy,
  KeyRound,
  PencilLine,
  Plus,
  School,
  UserMinus,
  UserRoundCheck,
  UsersRound,
} from 'lucide-react'
import {
  useClassroomQuery,
  useClassroomAction,
  useClassAssignments,
} from './useClassroom'
import { QueryState } from '../community/QueryState'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { AssignmentForm } from './AssignmentForm'
import { ClassAssignments } from './ClassAssignments'
import { RoomSearch, RoomToolbar } from './ClassroomUI'

function ClassSettings({ details, archive, busy }) {
  const action = useClassroomAction()
  return (
    <form
      className="room-form"
      onSubmit={async (e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        await action.run('update_class', {
          p_class_id: details.id,
          p_name: form.get('name'),
          p_description: form.get('description'),
          p_expected_revision: details.revision,
        })
      }}
    >
      <label>
        Tên lớp
        <input
          key={details.name}
          name="name"
          required
          minLength={2}
          maxLength={150}
          defaultValue={details.name}
        />
      </label>
      <label>
        Mô tả
        <textarea
          key={details.description}
          name="description"
          maxLength={1000}
          rows={3}
          defaultValue={details.description}
        />
      </label>
      <div className="study-actions">
        <button className="button" disabled={action.busy || busy}>
          Lưu thông tin lớp
        </button>
        <button
          type="button"
          className="room-danger"
          disabled={action.busy || busy}
          onClick={archive}
        >
          <Archive size={17} />
          Lưu trữ lớp
        </button>
      </div>
      <p role="status">{action.message}</p>
    </form>
  )
}

function JoinCode({ classId }) {
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState('')
  const action = useClassroomAction()
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setNotice('Đã sao chép mã lớp.')
    } catch {
      setNotice('Hãy chọn và sao chép mã trong ô bên cạnh.')
    }
  }
  return (
    <form
      className="room-form"
      onSubmit={async (e) => {
        e.preventDefault()
        const expires = new FormData(e.currentTarget).get('expires')
        setNotice('')
        const result = await action.run('rotate_class_code', {
          p_class_id: classId,
          p_expires_at: expires ? new Date(expires).toISOString() : null,
        })
        if (result.ok) setCode(result.data)
      }}
    >
      <p>
        Mã mới chỉ hiển thị trên trang này. Khi đổi mã, mã cũ sẽ hết hiệu lực và
        thành viên hiện tại vẫn ở trong lớp.
      </p>
      <div className="room-code">
        <label>
          Mã hết hạn lúc (tùy chọn, giờ thiết bị)
          <input type="datetime-local" name="expires" />
        </label>
        <button className="button" disabled={action.busy}>
          <KeyRound size={17} />
          Tạo / đổi mã lớp
        </button>
      </div>
      {code && (
        <div className="room-code">
          <label>
            Mã lớp mới
            <input
              readOnly
              autoComplete="off"
              value={code}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            className="button button-secondary"
            type="button"
            onClick={copy}
            disabled={action.busy}
          >
            <Copy size={16} />
            Sao chép mã
          </button>
        </div>
      )}
      <p role="status">{notice || action.message}</p>
    </form>
  )
}

const tools = [
  ['assign', Plus, 'Giao bài mới'],
  ['code', KeyRound, 'Mã tham gia lớp'],
  ['edit', PencilLine, 'Sửa thông tin lớp'],
]
function ClassTools({ data, busy, archive }) {
  const [panel, setPanel] = useState(null)
  return (
    <div className="room-tools">
      <div className="study-actions">
        {tools.map(([key, Icon, title]) => (
          <button
            key={key}
            className={key === 'assign' ? 'button' : 'button button-secondary'}
            aria-expanded={panel === key}
            aria-controls={'room-' + key}
            onClick={() => setPanel(panel === key ? null : key)}
          >
            <Icon size={17} />
            {title}
          </button>
        ))}
        <a href="#class-roster">
          <UsersRound size={17} />
          Thành viên ({data.roster.length})
        </a>
      </div>
      <div className="study-panel" id="room-assign" hidden={panel !== 'assign'}>
        <AssignmentForm
          classId={data.id}
          roster={data.roster}
          open={panel === 'assign'}
        />
      </div>
      <div className="study-panel" id="room-code" hidden={panel !== 'code'}>
        <JoinCode classId={data.id} />
      </div>
      <div className="study-panel" id="room-edit" hidden={panel !== 'edit'}>
        <ClassSettings details={data} busy={busy} archive={archive} />
      </div>
    </div>
  )
}

function Roster({ data, busy, onSelect }) {
  const [search, setSearch] = useState('')
  const members = data.roster.filter((m) =>
    m.display_name
      .toLocaleLowerCase('vi')
      .includes(search.trim().toLocaleLowerCase('vi')),
  )
  return (
    <section className="study-panel room-roster" id="class-roster">
      <div className="room-section-head">
        <h2>
          <UsersRound />
          Thành viên ({data.roster.length}/50)
        </h2>
        {data.roster.length > 1 && (
          <RoomSearch
            label="Tìm thành viên"
            value={search}
            onChange={setSearch}
          />
        )}
      </div>
      {!data.roster.length ? (
        <p>
          {data.status === 'active'
            ? 'Tạo mã lớp để mời học viên tham gia.'
            : 'Chưa có thành viên.'}
        </p>
      ) : (
        !members.length && <p>Không tìm thấy thành viên.</p>
      )}
      {members.map((member) => {
        const active = member.status === 'active'
        return (
          <article key={member.user_id} className="room-person">
            <span className="study-icon" aria-hidden="true">
              {Array.from(member.display_name.trim())[0]?.toLocaleUpperCase(
                'vi',
              )}
            </span>
            <div>
              <h3>{member.display_name}</h3>
              <p>
                {active ? 'Đang tham gia' : 'Đã loại'} ·{' '}
                {member.account_status === 'active'
                  ? 'Tài khoản đang hoạt động'
                  : 'Tài khoản đã khóa'}
              </p>
            </div>
            {data.status === 'active' && (
              <button
                className={active ? 'room-danger' : 'button button-secondary'}
                disabled={busy}
                onClick={() => onSelect(member)}
              >
                {active ? (
                  <>
                    <UserMinus size={16} />
                    Loại khỏi lớp
                  </>
                ) : (
                  <>
                    <UserRoundCheck size={16} />
                    Khôi phục thành viên
                  </>
                )}
              </button>
            )}
          </article>
        )
      })}
    </section>
  )
}

function Classroom({ id }) {
  const [confirm, setConfirm] = useState(null)
  const query = useClassroomQuery('get_class_detail', { p_class_id: id })
  const assignments = useClassAssignments(id)
  const action = useClassroomAction()
  function openConfirm(next) {
    action.setMessage('')
    setConfirm(next)
  }
  async function confirmAction() {
    const result =
      confirm.kind === 'archive'
        ? await action.run('archive_class', { p_class_id: id })
        : await action.run('set_class_member_status', {
            p_class_id: id,
            p_user_id: confirm.member.user_id,
            p_status: confirm.member.status === 'active' ? 'removed' : 'active',
          })
    if (result.ok) setConfirm(null)
  }
  return (
    <section className="room-page">
      <RoomToolbar
        to="/classes"
        label="Lớp học"
        busy={query.isFetching || assignments.isFetching || action.busy}
        refresh={() => {
          query.refetch()
          assignments.refetch()
        }}
      />
      <QueryState query={query}>
        {(data) => {
          const archived = data.status === 'archived'
          return (
            <>
              <header className="quiz-cover class-cover">
                <div>
                  <div className="quiz-subject">
                    <span>
                      <School size={17} />
                      {data.is_teacher ? 'Lớp tôi quản lý' : 'Lớp của tôi'}
                    </span>
                  </div>
                  <h1>{data.name}</h1>
                  <div className="quiz-byline">
                    <span
                      className="room-state"
                      data-tone={archived ? 'orange' : 'green'}
                    >
                      {archived ? <Archive size={16} /> : <Check size={16} />}
                      {archived ? 'Đã lưu trữ' : 'Đang hoạt động'}
                    </span>
                    {assignments.isSuccess && (
                      <span>{assignments.data.length} bài được giao</span>
                    )}
                  </div>
                  {data.description && data.description.length <= 140 && (
                    <p>{data.description}</p>
                  )}
                </div>
              </header>
              {data.description?.length > 140 && (
                <details className="study-panel room-description">
                  <summary>Giới thiệu lớp học</summary>
                  <p className="plain-text">{data.description}</p>
                </details>
              )}
              {archived && (
                <p className="room-note">
                  Lớp đã lưu trữ. Thành viên vẫn có thể hoàn thành lượt đã mở và
                  xem lại kết quả. Lớp không nhận thành viên, bài tập hoặc lượt
                  làm mới.
                </p>
              )}
              {data.is_teacher && !archived && (
                <ClassTools
                  data={data}
                  busy={action.busy}
                  archive={() => openConfirm({ kind: 'archive' })}
                />
              )}
              {!confirm && <p role="status">{action.message}</p>}
              <QueryState query={assignments}>
                {(items) => <ClassAssignments items={items} classroom={data} />}
              </QueryState>
              {data.is_teacher && (
                <Roster
                  data={data}
                  busy={action.busy}
                  onSelect={(member) => openConfirm({ kind: 'member', member })}
                />
              )}
            </>
          )
        }}
      </QueryState>
      <ConfirmDialog
        open={Boolean(confirm)}
        busy={action.busy}
        title={
          confirm?.kind === 'archive'
            ? 'Lưu trữ lớp?'
            : confirm?.member.status === 'active'
              ? 'Loại thành viên khỏi lớp?'
              : 'Khôi phục thành viên?'
        }
        onCancel={() => setConfirm(null)}
        onConfirm={confirmAction}
      >
        {confirm?.member && <strong>{confirm.member.display_name}</strong>}
        <p>
          {confirm?.kind === 'archive'
            ? 'Ngừng nhận thành viên, giao bài và mở lượt mới. Lịch sử và các lượt đang làm vẫn được giữ.'
            : confirm?.member.status === 'active'
              ? 'Các bài đã giao sẽ bị thu hồi. Hệ thống sẽ chốt lượt đang làm theo câu trả lời đã lưu.'
              : 'Lượt đã chốt sẽ không mở lại. Dùng “Thêm người nhận” trong từng bài để giao lại cho thành viên này.'}
        </p>
        <p role="status">{action.message}</p>
      </ConfirmDialog>
    </section>
  )
}

export default function ClassPage() {
  const { id } = useParams()
  return <Classroom key={id} id={id} />
}
