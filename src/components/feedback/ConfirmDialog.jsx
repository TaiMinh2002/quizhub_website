import { useEffect, useId, useRef } from 'react'
import { Button } from '../ui/Button'
export function ConfirmDialog({
  open,
  title,
  children,
  onConfirm,
  onCancel,
  busy = false,
}) {
  const dialog = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const element = dialog.current
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-busy={busy || undefined}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
      className="confirm-dialog"
    >
      <h2 id={titleId}>{title}</h2>
      <div>{children}</div>
      <div className="hero-actions">
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={onCancel}
        >
          Hủy
        </Button>
        <Button type="button" disabled={busy} onClick={onConfirm}>
          {busy ? 'Đang xử lý…' : 'Xác nhận'}
        </Button>
      </div>
    </dialog>
  )
}
