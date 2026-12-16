import { ArrowLeft, RefreshCw, Search } from 'lucide-react'
import { Link } from 'react-router-dom'

export function RoomToolbar({ to, label, busy, refresh }) {
  return (
    <div className="room-toolbar">
      <Link to={to}>
        <ArrowLeft size={17} />
        {label}
      </Link>
      <button
        type="button"
        className="button button-secondary"
        disabled={busy}
        onClick={refresh}
      >
        <RefreshCw size={16} /> {busy ? 'Đang tải…' : 'Làm mới'}
      </button>
    </div>
  )
}

export function RoomSearch({ label, value, onChange }) {
  return (
    <label className="room-search">
      <Search size={17} />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

export function Recipients({ roster, selected, onChange, legend, disabled }) {
  const eligible = roster.filter(
    (m) => m.status === 'active' && m.account_status === 'active',
  )
  return (
    <fieldset disabled={disabled} className="room-picker">
      <legend>
        {legend} ({selected.length}/{eligible.length})
      </legend>
      {!eligible.length && <p>Chưa có thành viên đủ điều kiện nhận bài.</p>}
      <div>
        {eligible.map((m) => (
          <label key={m.user_id}>
            <input
              type="checkbox"
              checked={selected.includes(m.user_id)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...selected, m.user_id]
                    : selected.filter((id) => id !== m.user_id),
                )
              }
            />
            {m.display_name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
