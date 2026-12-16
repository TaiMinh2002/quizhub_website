import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BookOpen, MessageSquare } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { Pager, QueryState } from '../community/QueryState'
import { Schedule } from '../catalog/QuizMetrics'
import { EmptyState } from '../../components/feedback/States'
import { rpc } from '../../lib/rpc'
import { useStudentNotifications } from './useStudentNotifications'

const pageSize = 24

export default function NotificationsPage() {
  const { profile } = useAuth()
  const [page, setPage] = useState(0)
  const query = useStudentNotifications(profile, page * pageSize, pageSize)
  const client = useQueryClient()
  const mark = useMutation({
    mutationFn: (notice) =>
      rpc('read_student_notification', {
        p_notification_id: notice.id,
        p_revision: notice.revision,
      }),
    onSettled: () =>
      client.invalidateQueries({
        queryKey: ['student-notifications', profile.id],
      }),
  })

  return (
    <section className="notification-page">
      <h1>Thông báo</h1>
      {profile.status !== 'active' ? (
        <EmptyState title="Thông báo chưa khả dụng">
          Tài khoản cần hoạt động để xem thông báo.
        </EmptyState>
      ) : (
        <QueryState query={query}>
          {(data) => (
            <>
              {!data.items.length && (
                <EmptyState title="Chưa có thông báo">
                  Bài được giao và nhận xét của giáo viên sẽ xuất hiện ở đây.
                </EmptyState>
              )}
              <ul className="notification-list">
                {data.items.map((notice) => {
                  const feedback = Boolean(notice.attempt_id)
                  const Icon = feedback ? MessageSquare : BookOpen
                  const unread = !notice.read_at
                  const target = feedback
                    ? `/attempt/${notice.attempt_id}/result`
                    : `/classes/${notice.class_id}/assignments/${notice.assignment_id}`
                  return (
                    <li
                      key={notice.id}
                      className="study-panel"
                      data-unread={unread}
                    >
                      <Link
                        to={target}
                        onClick={() => {
                          if (unread) mark.mutate(notice)
                        }}
                      >
                        <Icon size={21} aria-hidden="true" />
                        <span>
                          <strong>
                            {feedback
                              ? 'Nhận xét của giáo viên'
                              : 'Bài mới được giao'}
                          </strong>
                          <span>
                            {notice.assignment_title}
                            {notice.class_name && ` · ${notice.class_name}`}
                          </span>
                        </span>
                        <span>
                          <Schedule value={notice.available_at} />
                          {unread && (
                            <span className="notification-unread">
                              Chưa đọc
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
              <Pager
                page={page}
                setPage={setPage}
                count={data.total - page * pageSize}
                limit={pageSize + 1}
              />
            </>
          )}
        </QueryState>
      )}
    </section>
  )
}
