import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { rpc } from '../../lib/rpc'
import { useAuth } from '../auth/authContext'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import { ErrorState, Skeleton } from '../../components/feedback/States'
export default function AuditPage() {
  const { profile } = useAuth()
  const [page, setPage] = useState(0)
  const query = useQuery({
    queryKey: ['audit', profile.id, page],
    queryFn: () => rpc('list_audit_logs', { p_offset: page * 25, p_limit: 25 }),
  })
  return (
    <section>
      <h1>Nhật ký quản trị</h1>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <ErrorState
          message={errorMessage(query.error)}
          onRetry={() => query.refetch()}
        />
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Thời điểm</th>
                  <th>Thao tác</th>
                  <th>Đối tượng</th>
                  <th>Thay đổi</th>
                </tr>
              </thead>
              <tbody>
                {query.data.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      {new Date(entry.created_at).toLocaleString('vi-VN')}
                    </td>
                    <td>{entry.action}</td>
                    <td>{entry.target_type}</td>
                    <td>
                      <code>{JSON.stringify(entry.metadata)}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!query.data.length && <p>Chưa có thao tác được ghi nhận.</p>}
        </>
      )}
      <div className="hero-actions">
        <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
          Trang trước
        </Button>
        <Button
          disabled={!query.data || query.data.length < 25}
          onClick={() => setPage(page + 1)}
        >
          Trang sau
        </Button>
      </div>
    </section>
  )
}
