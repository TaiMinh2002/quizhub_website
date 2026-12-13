import { Link, useMatch, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { env } from '../../lib/env'
import { QuizCatalog } from './QuizCatalog'
import { getTaxonomy } from './api'
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/feedback/States'
export default function ExplorePage() {
  const { slug } = useParams()
  const query = useQuery({
    queryKey: ['taxonomy'],
    enabled: env.configured,
    queryFn: getTaxonomy,
  })
  const isSubject = Boolean(useMatch('/subjects/:slug'))
  const category =
    !isSubject && query.data?.categories.find((item) => item.slug === slug)
  const subject =
    isSubject && query.data?.subjects.find((item) => item.slug === slug)
  const title = category?.name || subject?.name || 'Khám phá kiến thức'
  return (
    <section className="page-width page-section">
      <p className="eyebrow">TÌM ĐIỀU BẠN MUỐN HỌC</p>
      <h1>{title}</h1>
      <p className="lead">Bắt đầu từ một lĩnh vực bạn quan tâm.</p>
      {!env.configured ? (
        <EmptyState title="Nội dung chưa sẵn sàng">
          Kết nối dữ liệu đang được thiết lập. Bạn có thể quay lại sau.
        </EmptyState>
      ) : query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <ErrorState
          message="Không thể kết nối danh mục. Vui lòng thử lại."
          onRetry={() => query.refetch()}
        />
      ) : slug && !category && !subject ? (
        <EmptyState title="Không tìm thấy danh mục">
          <Link to="/explore">Xem tất cả lĩnh vực</Link>
        </EmptyState>
      ) : (
        <>
          {slug && <Link to="/explore">← Tất cả lĩnh vực</Link>}
          {subject ? (
            <>
              <h2>Chủ đề</h2>
              <div className="feature-grid">
                {query.data.topics
                  .filter((topic) => topic.subject_id === subject.id)
                  .map((topic) => (
                    <article key={topic.id}>
                      <h3>{topic.name}</h3>
                    </article>
                  ))}
              </div>
            </>
          ) : (
            <div className="feature-grid">
              {(category
                ? query.data.subjects.filter(
                    (item) => item.category_id === category.id,
                  )
                : query.data.categories
              ).map((item) => (
                <article key={item.id}>
                  <h2>
                    <Link
                      to={`/${category ? 'subjects' : 'categories'}/${item.slug}`}
                    >
                      {item.name}
                    </Link>
                  </h2>
                  <p>{item.description}</p>
                  {!category && (
                    <ul>
                      {query.data.subjects
                        .filter((entry) => entry.category_id === item.id)
                        .map((entry) => (
                          <li key={entry.id}>
                            <Link to={`/subjects/${entry.slug}`}>
                              {entry.name}
                            </Link>
                          </li>
                        ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          )}
          <QuizCatalog
            key={slug || 'all'}
            taxonomy={query.data}
            categoryId={category?.id || null}
            subjectId={subject?.id || null}
          />
          {!subject &&
            !(
              category
                ? query.data.subjects.filter(
                    (item) => item.category_id === category.id,
                  )
                : query.data.categories
            ).length && (
              <EmptyState title="Chưa có danh mục">
                Nội dung sẽ xuất hiện khi được công bố.
              </EmptyState>
            )}
        </>
      )}
    </section>
  )
}
