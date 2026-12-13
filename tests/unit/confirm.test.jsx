import { it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ConfirmDialog } from '../../src/components/feedback/ConfirmDialog'
it('confirm and cancel never submit the enclosing form', () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
  const submit = vi.fn((e) => e.preventDefault()),
    confirm = vi.fn(),
    cancel = vi.fn()
  render(
    <form onSubmit={submit}>
      <ConfirmDialog
        open
        title="Xác nhận thao tác"
        onConfirm={confirm}
        onCancel={cancel}
      >
        <p>Thông tin thao tác</p>
      </ConfirmDialog>
    </form>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận', exact: true }))
  fireEvent.click(screen.getByRole('button', { name: 'Hủy', exact: true }))
  expect(confirm).toHaveBeenCalledOnce()
  expect(cancel).toHaveBeenCalledOnce()
  expect(submit).not.toHaveBeenCalled()
})
it('disables confirmation/cancel and ignores Escape while a request is pending', () => {
  const confirm = vi.fn(),
    cancel = vi.fn()
  const { container } = render(
    <ConfirmDialog
      open
      busy
      title="Đang cập nhật"
      onConfirm={confirm}
      onCancel={cancel}
    />,
  )
  expect(screen.getByRole('dialog')).toHaveAttribute('aria-busy', 'true')
  const button = screen.getByRole('button', { name: 'Đang xử lý…' })
  expect(button).toBeDisabled()
  expect(
    screen.getByRole('button', { name: 'Hủy', exact: true }),
  ).toBeDisabled()
  fireEvent.click(button)
  fireEvent(
    container.querySelector('dialog'),
    new Event('cancel', { cancelable: true }),
  )
  expect(confirm).not.toHaveBeenCalled()
  expect(cancel).not.toHaveBeenCalled()
})
