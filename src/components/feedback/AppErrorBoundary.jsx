import { Component } from 'react'
import { ErrorState } from './States'
export class AppErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed)
      return (
        <main className="page-width page-section">
          <ErrorState
            message="Không tải được giao diện. Kiểm tra kết nối rồi tải lại trang. Kết quả đã lưu trên server được giữ."
            onRetry={() => window.location.reload()}
          />
        </main>
      )
    return this.props.children
  }
}
