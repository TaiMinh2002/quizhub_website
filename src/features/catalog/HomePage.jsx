import { useTranslation } from '../language/useLanguage'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CirclePlus,
  Layers,
  LayoutGrid,
  Sparkles,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { ErrorState, Skeleton } from '../../components/feedback/States'
import { QuizCard } from '../../components/quiz/QuizCard'
import { env } from '../../lib/env'
import { rpc } from '../../lib/rpc'
import { getTaxonomy } from './api'
import { CategoryGrid } from './CategoryGrid'

function HomeCatalog() {
  const t = useTranslation()
  const taxonomy = useQuery({ queryKey: ['taxonomy'], queryFn: getTaxonomy })
  const latest = useQuery({
    queryKey: ['public-quizzes', 'latest', 3],
    queryFn: () => rpc('list_public_quizzes', { p_limit: 3 }),
  })
  return (
    <>
      <section className="home-section">
        <div className="section-heading">
          <h2>
            <LayoutGrid aria-hidden="true" />
            {t('Lĩnh vực học tập')}
          </h2>
          <Link to="/explore">
            {t('Xem tất cả')} <ArrowRight size={18} />
          </Link>
        </div>
        {taxonomy.isPending ? (
          <Skeleton />
        ) : taxonomy.isError ? (
          <ErrorState
            message="Không tải được danh mục học tập."
            onRetry={() => taxonomy.refetch()}
          />
        ) : taxonomy.data.categories.length ? (
          <CategoryGrid
            categories={taxonomy.data.categories.slice(0, 8)}
            subjects={taxonomy.data.subjects}
          />
        ) : (
          <p>Chưa có lĩnh vực nào được công bố.</p>
        )}
      </section>
      <section className="home-section">
        <div className="section-heading">
          <h2>
            <Layers aria-hidden="true" />
            {t('Đề thi mới nhất')}
          </h2>
          <Link to="/explore">
            {t('Kho đề thi')} <ArrowRight size={18} />
          </Link>
        </div>
        {latest.isPending ? (
          <Skeleton />
        ) : latest.isError ? (
          <ErrorState
            message="Không tải được đề thi mới."
            onRetry={() => latest.refetch()}
          />
        ) : latest.data.length ? (
          <div className="feature-grid">
            {latest.data.map((quiz) => (
              <QuizCard key={quiz.id} quiz={quiz} />
            ))}
          </div>
        ) : (
          <div className="empty-quizzes">
            <p>
              Chưa có đề thi công khai. Nếu đã có mã đề, bạn có thể tham gia
              ngay.
            </p>
            <Link className="button button-secondary" to="/join">
              Nhập mã đề <ArrowRight size={18} />
            </Link>
          </div>
        )}
      </section>
    </>
  )
}

export default function HomePage() {
  const t = useTranslation()
  return (
    <>
      <section className="hero">
        <div className="sky" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="page-width hero-copy">
          <p className="hero-tag">
            <Sparkles size={17} aria-hidden="true" />{' '}
            {t('Mỗi ngày một bước tiến')}
          </p>
          <h1>
            {t('Kiến thức mở.')}
            <br />
            <em>{t('Khả năng vô hạn.')}</em>
          </h1>
          <p className="hero-description">
            Khám phá kho đề thi đa lĩnh vực, luyện tập theo nhịp độ riêng và
            chia sẻ kiến thức cùng cộng đồng QuizHub.
          </p>
          <div className="hero-actions">
            <Button asChild>
              <Link to="/explore">
                {t('Khám phá đề thi')} <ArrowRight size={20} />
              </Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/creator/quizzes/new">
                <CirclePlus size={20} /> {t('Tạo đề thi')}
              </Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/demo">{t('Làm bài thử')}</Link>
            </Button>
          </div>
        </div>
      </section>
      <div className="page-width home-catalog">
        {env.configured ? (
          <HomeCatalog />
        ) : (
          <p role="status">
            Kết nối dữ liệu đang được thiết lập. Danh mục và đề thi sẽ xuất hiện
            khi kết nối sẵn sàng.
          </p>
        )}
      </div>
    </>
  )
}
