import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthContext } from '../../src/features/auth/authContext'
import ProfilePage from '../../src/features/profile/ProfilePage'
import AdminUsersPage from '../../src/features/admin/AdminUsersPage'
const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('../../src/lib/rpc', () => ({ rpc: mocks.rpc }))
beforeEach(() => {
  vi.clearAllMocks()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
function mount(element) {
  const refreshProfile = vi.fn().mockResolvedValue(undefined)
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AuthContext.Provider
        value={{
          profile: {
            id: 'admin-id',
            display_name: 'Admin',
            role: 'admin',
            status: 'active',
            leaderboard_opt_in: false,
          },
          refreshProfile,
        }}
      >
        {element}
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return refreshProfile
}
it('submits only editable profile fields and refreshes server profile', async () => {
  mocks.rpc.mockResolvedValue({})
  const refresh = mount(<ProfilePage />)
  fireEvent.change(screen.getByLabelText('Tên hiển thị'), {
    target: { value: 'Tên mới' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))
  await waitFor(() =>
    expect(mocks.rpc).toHaveBeenCalledWith('update_my_profile', {
      p_display_name: 'Tên mới',
      p_leaderboard_opt_in: false,
    }),
  )
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
})
it('requires confirmation before changing another user role, and disables self changes', async () => {
  mocks.rpc.mockImplementation((name) =>
    Promise.resolve(
      name === 'admin_list_users'
        ? [
            {
              id: 'admin-id',
              display_name: 'Admin',
              role: 'admin',
              status: 'active',
            },
            {
              id: 'other-id',
              display_name: 'Other',
              role: 'member',
              status: 'active',
            },
          ]
        : null,
    ),
  )
  mount(<AdminUsersPage />)
  const select = await screen.findByLabelText('Vai trò của Other')
  expect(screen.getByLabelText('Vai trò của Admin')).toBeDisabled()
  fireEvent.change(select, { target: { value: 'teacher' } })
  expect(mocks.rpc).not.toHaveBeenCalledWith(
    'admin_set_user_role',
    expect.anything(),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
  await waitFor(() =>
    expect(mocks.rpc).toHaveBeenCalledWith('admin_set_user_role', {
      p_user_id: 'other-id',
      p_role: 'teacher',
    }),
  )
})
