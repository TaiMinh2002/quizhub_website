import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { useAuth } from '../auth/authContext'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/feedback/States'
export default function AdminUsersPage() {
  const { profile } = useAuth()
  const client = useQueryClient()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [change, setChange] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const query = useQuery({
    queryKey: ['admin-users', profile.id, page, filter],
    queryFn: () =>
      rpc('admin_list_users', {
        p_offset: page * 25,
        p_limit: 25,
        p_search: filter,
      }),
  })
  async function confirm() {
    if (busy) return
    setBusy(true)
    try {
      await rpc(
        change.kind === 'role'
          ? 'admin_set_user_role'
          : 'admin_set_user_status',
        {
          p_user_id: change.user.id,
          [change.kind === 'role' ? 'p_role' : 'p_status']: change.value,
        },
      )
      await client.invalidateQueries({ queryKey: ['admin-users'] })
      setMessage('Đã cập nhật tài khoản.')
      setChange(null)
    } catch (error) {
      setMessage(errorMessage(error))
      setChange(null)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section>
      <h1>Quản lý tài khoản</h1>
      <form
        className="search-row"
        onSubmit={(event) => {
          event.preventDefault()
          setPage(0)
          setFilter(search.trim())
        }}
      >
        <label>
          Tìm theo tên
          <input
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <Button>Tìm kiếm</Button>
      </form>
      <p role="status">{message}</p>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <ErrorState
          message={errorMessage(query.error)}
          onRetry={() => query.refetch()}
        />
      ) : !query.data.length ? (
        <EmptyState>Không có tài khoản phù hợp.</EmptyState>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Tên hiển thị</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((user) => (
                <tr key={user.id}>
                  <td>
                    {user.display_name}
                    {user.id === profile.id && ' (Bạn)'}
                  </td>
                  <td>
                    <select
                      aria-label={`Vai trò của ${user.display_name}`}
                      value={user.role}
                      disabled={busy || user.id === profile.id}
                      onChange={(event) =>
                        setChange({
                          user,
                          kind: 'role',
                          value: event.target.value,
                        })
                      }
                    >
                      {['member', 'teacher', 'moderator', 'admin'].map(
                        (role) => (
                          <option key={role}>{role}</option>
                        ),
                      )}
                    </select>
                  </td>
                  <td>
                    <Button
                      variant="secondary"
                      disabled={busy || user.id === profile.id}
                      onClick={() =>
                        setChange({
                          user,
                          kind: 'status',
                          value:
                            user.status === 'active' ? 'suspended' : 'active',
                        })
                      }
                    >
                      {user.status === 'active' ? 'Tạm khóa' : 'Mở khóa'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="hero-actions">
        <Button
          variant="secondary"
          disabled={page === 0 || busy}
          onClick={() => setPage(page - 1)}
        >
          Trang trước
        </Button>
        <Button
          variant="secondary"
          disabled={!query.data || query.data.length < 25 || busy}
          onClick={() => setPage(page + 1)}
        >
          Trang sau
        </Button>
      </div>
      <ConfirmDialog
        open={Boolean(change)}
        title="Xác nhận thay đổi quyền truy cập"
        onCancel={() => {
          if (!busy) setChange(null)
        }}
        onConfirm={confirm}
      >
        <p>
          {change &&
            `${change.user.display_name}: chuyển ${change.kind === 'role' ? 'vai trò' : 'trạng thái'} thành ${change.value}.`}
        </p>
        {busy && <p role="status">Đang cập nhật…</p>}
      </ConfirmDialog>
    </section>
  )
}
