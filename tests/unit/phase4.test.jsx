import { beforeEach, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { GeneratorPanel } from '../../src/features/tools/GeneratorPanel'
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
function mount(props = {}) {
  const reload = vi.fn()
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <GeneratorPanel
        quizId="quiz"
        bankId="bank"
        revision={4}
        dirty={false}
        topics={[]}
        onReload={reload}
        {...props}
      />
    </QueryClientProvider>,
  )
  fireEvent.click(screen.getByText('Sinh đề ngẫu nhiên từ ngân hàng đã chọn'))
  return reload
}
it('requires saving local edits before replacing draft items', () => {
  mount({ dirty: true })
  expect(screen.getByRole('button', { name: 'Sinh 10 câu' })).toBeDisabled()
  expect(mocks.rpc).not.toHaveBeenCalled()
})
it('requires confirmation, reports exact shortage, and preserves the local draft on shortage', async () => {
  mocks.rpc.mockResolvedValue({
    ok: false,
    error: 'INSUFFICIENT_QUESTIONS',
    missing: { easy: 1, medium: 2, hard: 3 },
  })
  const reload = mount()
  fireEvent.click(screen.getByRole('button', { name: 'Sinh 10 câu' }))
  expect(mocks.rpc).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
  await screen.findByText(
    'Thiếu: 1 dễ, 2 vừa, 3 khó. Hãy giảm số lượng hoặc bổ sung câu độc lập.',
  )
  expect(reload).not.toHaveBeenCalled()
  expect(mocks.rpc).toHaveBeenCalledWith(
    'generate_draft_items',
    expect.objectContaining({
      p_expected_revision: 4,
      p_easy_count: 5,
      p_medium_count: 3,
      p_hard_count: 2,
      p_topic_ids: [],
    }),
  )
})
it('reloads the saved draft after a successful generation and never publishes automatically', async () => {
  mocks.rpc.mockResolvedValue({ ok: true, revision: 5, selected_count: 10 })
  const reload = mount()
  fireEvent.click(screen.getByRole('button', { name: 'Sinh 10 câu' }))
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
  await waitFor(() => expect(reload).toHaveBeenCalledOnce())
  expect(mocks.rpc).toHaveBeenCalledTimes(1)
  expect(
    await screen.findByText('Đã tạo draft 10 câu. Chưa xuất bản.'),
  ).toBeInTheDocument()
})
