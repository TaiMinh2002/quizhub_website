import { Button } from '../ui/Button'
export function EmptyState({ title = 'Chưa có nội dung', children }) {
  return (
    <section className="state">
      <h2>{title}</h2>
      <p>{children}</p>
    </section>
  )
}
export function ErrorState({ message, onRetry }) {
  return (
    <section className="state" role="alert">
      <h2>Không tải được dữ liệu</h2>
      <p>{message}</p>
      {onRetry && <Button onClick={onRetry}>Thử lại</Button>}
    </section>
  )
}
export function Skeleton() {
  return (
    <div className="skeleton" role="status">
      Đang tải nội dung…
    </div>
  )
}
