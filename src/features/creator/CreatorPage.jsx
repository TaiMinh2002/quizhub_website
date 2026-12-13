import { Link } from 'react-router-dom'
export default function CreatorPage() {
  return (
    <section>
      <p className="eyebrow">CHIA SẺ ĐIỀU BẠN BIẾT</p>
      <h1>Không gian tác giả</h1>
      <p>
        Bắt đầu bằng ngân hàng câu hỏi, sau đó chọn câu, xem trước và xuất bản
        đề.
      </p>
      <div className="feature-grid">
        <article className="list-card">
          <h2>Ngân hàng câu hỏi</h2>
          <p>Soạn bốn dạng câu, công thức, code và đoạn đọc hiểu dùng chung.</p>
          <Link className="button" to="/creator/banks">
            Quản lý ngân hàng
          </Link>
        </article>
        <article className="list-card">
          <h2>Đề thi của bạn</h2>
          <p>
            Chọn câu hỏi và cấu hình đề riêng tư, công khai hoặc chia sẻ bằng
            mã.
          </p>
          <Link className="button" to="/creator/quizzes">
            Quản lý đề
          </Link>
        </article>
      </div>
    </section>
  )
}
