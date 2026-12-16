import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardList, Library, Plus } from 'lucide-react'
import { StudyHeader } from '../../components/layout/StudyUI'
export default function CreatorPage() {
  return (
    <section>
      <StudyHeader
        art="creator"
        title="Không gian tác giả"
        description="Xây dựng kho câu hỏi, tạo đề và chia sẻ với người học."
      >
        <Link className="button" to="/creator/quizzes/new">
          <Plus size={18} />
          Tạo đề mới
        </Link>
      </StudyHeader>
      <div className="creator-tools">
        <article className="study-panel" data-tone="blue">
          <span className="study-icon">
            <Library />
          </span>
          <h2>Ngân hàng câu hỏi</h2>
          <p>
            Soạn từng câu, thêm bài đọc hoặc nhập nhiều câu hỏi cùng lúc từ
            Excel.
          </p>
          <Link to="/creator/banks">
            Quản lý ngân hàng <ArrowRight size={17} />
          </Link>
        </article>
        <article className="study-panel" data-tone="purple">
          <span className="study-icon">
            <ClipboardList />
          </span>
          <h2>Đề thi của bạn</h2>
          <p>
            Tiếp tục bản nháp, chia sẻ đề đã xuất bản và theo dõi thống kê làm
            bài.
          </p>
          <Link to="/creator/quizzes">
            Quản lý đề <ArrowRight size={17} />
          </Link>
        </article>
      </div>
      <section className="study-panel creator-guide">
        <h2>Cách tạo đề đầu tiên</h2>
        <ol>
          <li>
            <Link to="/creator/banks">Soạn câu hỏi</Link>
            <p>Tạo ngân hàng theo môn và thêm câu hỏi kèm đáp án.</p>
          </li>
          <li>
            <Link to="/creator/quizzes/new">Ghép thành đề</Link>
            <p>Chọn câu hỏi, đặt thời gian và quyền truy cập.</p>
          </li>
          <li>
            <Link to="/creator/quizzes">Xuất bản</Link>
            <p>Mở bản nháp, xem trước nội dung rồi xuất bản đề.</p>
          </li>
        </ol>
      </section>
    </section>
  )
}
