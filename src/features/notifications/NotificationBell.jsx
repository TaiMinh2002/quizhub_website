import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStudentNotifications } from './useStudentNotifications'

export function NotificationBell({ profile }) {
  const query = useStudentNotifications(profile, 0, 1)
  const unread = query.isError ? 0 : (query.data?.unread_count ?? 0)
  return (
    <Link
      className="icon-button notification-bell"
      to="/notifications"
      title="Thông báo"
      aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
    >
      <Bell size={21} aria-hidden="true" />
      {unread > 0 && (
        <span aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
      )}
    </Link>
  )
}
