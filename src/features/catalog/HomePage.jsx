import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Layers, Sparkles, Check } from 'lucide-react'
import { Button } from '../../components/ui/Button'
export default function HomePage() {
  return (
    <>
      <section className="hero page-width">
        <div className="hero-copy">
          <p className="eyebrow">
            <span /> MỖI NGÀY MỘT BƯỚC TIẾN
          </p>
          <h1>
            Kiến thức mở.
            <br />
            <em>Khả năng vô hạn.</em>
          </h1>
          <p className="hero-description">
            Khám phá kiến thức, luyện tập theo nhịp độ riêng và chia sẻ những
            điều bạn biết. Hành trình học tập của bạn bắt đầu tại đây.
          </p>
          <div className="hero-actions">
            <Button asChild>
              <Link to="/explore">
                Khám phá đề thi <ArrowRight size={18} />
              </Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/creator">Tạo đề của bạn</Link>
            </Button>
          </div>
          <p className="hero-note">
            <Check size={16} /> Được thiết kế cho mọi lĩnh vực học tập
          </p>
        </div>
        <div className="learning-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-card">
            <span className="art-label">HÔM NAY BẠN MUỐN HỌC GÌ?</span>
            <BookOpen size={48} />
            <strong>
              Một chút tò mò.
              <br />
              Một thế giới kiến thức.
            </strong>
            <div className="art-lines">
              <i />
              <i />
              <i />
            </div>
            <span className="art-bottom">KHÁM PHÁ · LUYỆN TẬP · CHIA SẺ</span>
          </div>
          <span className="floating-note">
            <Sparkles size={21} /> Cứ thử, rồi bạn sẽ biết.
          </span>
        </div>
      </section>
      <section className="intro-section">
        <div className="page-width">
          <p className="eyebrow">KHÔNG CHỈ LÀ NHỮNG CÂU HỎI</p>
          <h2>Không gian cho sự tiến bộ.</h2>
          <div className="feature-grid">
            {[
              [
                BookOpen,
                'Học điều bạn quan tâm',
                'Một quiz engine cho ngoại ngữ, khoa học, công nghệ và nhiều lĩnh vực khác.',
              ],
              [
                Layers,
                'Luyện tập có định hướng',
                'Thiết kế hướng đến trải nghiệm làm bài, xem kết quả và ôn lại kiến thức.',
              ],
              [
                Sparkles,
                'Chia sẻ điều bạn biết',
                'Xây dựng ngân hàng câu hỏi và chia sẻ đề thi do chính bạn tạo.',
              ],
            ].map(([Icon, title, description]) => (
              <article key={title}>
                <Icon size={24} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
          <p className="development-note">
            QuizHub đang trong giai đoạn xây dựng và kiểm thử trước khi mở rộng
            cho cộng đồng.
          </p>
        </div>
      </section>
    </>
  )
}
