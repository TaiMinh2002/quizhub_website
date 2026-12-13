import { beforeEach, it, expect, vi } from 'vitest'
import {
  renderHook,
  render,
  screen,
  fireEvent,
  act,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthContext } from '../../src/features/auth/authContext'
import { useModerationAction } from '../../src/features/moderation/useModeration'
import ReportsPage from '../../src/features/moderation/ReportsPage'
import { rpc } from '../../src/lib/rpc'

vi.mock('../../src/lib/rpc', () => ({ rpc: vi.fn() }))
const profile = { id: 'staff', role: 'moderator', status: 'active' }
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={{ profile }}>
        {children}
      </AuthContext.Provider>
    </QueryClientProvider>
  )
  return { client, wrapper }
}
beforeEach(() => {
  vi.resetAllMocks()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})

it('sends one mutation for repeated confirmations in the same render and unlocks after settlement', async () => {
  const { wrapper, client } = setup()
  let settle
  rpc.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        settle = resolve
      }),
  )
  const { result } = renderHook(useModerationAction, { wrapper })
  let first, duplicate
  act(() => {
    first = result.current.run('moderate_quiz', { p_status: 'hidden' })
    duplicate = result.current.run('moderate_quiz', { p_status: 'hidden' })
  })
  expect(await duplicate).toEqual({ ok: false, code: 'ACTION_PENDING' })
  expect(rpc).toHaveBeenCalledTimes(1)
  expect(result.current.busy).toBe(true)
  await act(async () => {
    settle(null)
    await first
  })
  expect(result.current.busy).toBe(false)
  rpc.mockRejectedValueOnce(new Error('private-driver-message'))
  await act(async () => {
    await result.current.run('moderate_quiz', {})
  })
  expect(result.current.busy).toBe(false)
  expect(result.current.message).not.toContain('private-driver-message')
  rpc.mockResolvedValueOnce(null)
  await act(async () => {
    expect((await result.current.run('moderate_quiz', {})).ok).toBe(true)
  })
  client.clear()
})

it('keeps the confirmed report snapshot across refetches, then requires a fresh decision after conflict', async () => {
  const { wrapper, client } = setup()
  let status = 'open'
  const detail = () => ({
    id: 'report',
    target_type: 'quiz',
    reason: 'spam',
    details: 'Nội dung cần xem xét',
    status,
    quiz: { id: 'quiz', title: 'Đề cần xem xét', moderation_status: 'visible' },
  })
  rpc.mockImplementation(async (name, params) => {
    if (name === 'list_admin_reports')
      return params.p_status === status ? [detail()] : []
    if (name === 'get_moderation_report') return detail()
    if (name === 'resolve_report') {
      if (params.p_expected_status !== status)
        throw new Error('REVISION_CONFLICT')
      status = params.p_status
      return null
    }
    throw new Error(`Unexpected RPC: ${name}`)
  })
  render(<ReportsPage />, { wrapper })
  fireEvent.click(
    await screen.findByRole('button', { name: 'Xem báo cáo', exact: true }),
  )
  const reason = await screen.findByLabelText(
    'Lý do xử lý (người báo cáo sẽ thấy)',
  )
  fireEvent.change(reason, { target: { value: 'Đã kiểm tra và xử lý spam' } })
  fireEvent.change(screen.getByLabelText('Trạng thái tiếp theo'), {
    target: { value: 'resolved' },
  })
  fireEvent.click(
    screen.getByRole('button', { name: 'Cập nhật báo cáo', exact: true }),
  )
  expect(screen.getByRole('dialog')).toBeVisible()
  status = 'in_review'
  await act(async () => {
    client.setQueryData(
      [
        'moderation',
        profile.id,
        'get_moderation_report',
        { p_report_id: 'report' },
      ],
      detail(),
    )
  })
  await waitFor(() =>
    expect(screen.getByText('Spam · Đang xem xét')).toBeVisible(),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận', exact: true }))
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  expect(rpc).toHaveBeenCalledWith(
    'resolve_report',
    expect.objectContaining({ p_expected_status: 'open' }),
  )
  expect(status).toBe('in_review')
  expect(reason).toHaveValue('Đã kiểm tra và xử lý spam')
  expect(
    screen.getByText(/Hãy xem trạng thái mới và xác nhận lại/),
  ).toBeVisible()
  fireEvent.click(
    screen.getByRole('button', { name: 'Cập nhật báo cáo', exact: true }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận', exact: true }))
  await waitFor(() => expect(reason).toHaveValue(''))
  expect(rpc).toHaveBeenCalledWith(
    'resolve_report',
    expect.objectContaining({ p_expected_status: 'in_review' }),
  )
  expect(status).toBe('resolved')
  client.clear()
})
