import { useState } from 'react'
import { Link, useMatch, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, BookOpen } from 'lucide-react'
import { env } from '../../lib/env'
import { QuizCatalog } from './QuizCatalog'
import { CategoryGrid } from './CategoryGrid'
import { getTaxonomy } from './api'
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/feedback/States'

function SubjectLinks({ subjects }) {
  return (
    <div className="subject-links">
      {subjects.map((item) => (
        <Link key={item.id} to={`/subjects/${item.slug}`}>
          <BookOpen size={16} />
          {item.name}
        </Link>
      ))}
    </div>
  )
}

function normalizeName(name) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('đ', 'd')
}

function SubjectBrowser({ categories, subjects }) {
  const [filter, setFilter] = useState('')
  const term = normalizeName(filter.trim())
  const matches = subjects.filter((item) =>
    normalizeName(item.name).includes(term),
  )
  return (
    <>
      <label className="subject-search">
        Tìm môn học
        <input
          type="search"
          placeholder="Ví dụ: Hóa học, Tiếng Nhật, Ngữ văn"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </label>
      {!term ? (
        <CategoryGrid categories={categories} subjects={subjects} />
      ) : matches.length ? (
        <SubjectLinks subjects={matches} />
      ) : (
        <p role="status">Không tìm thấy môn học phù hợp.</p>
      )}
    </>
  )
}

export default function ExplorePage() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const term = (params.get('q') || '').trim().slice(0, 100)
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
  const subjects = query.data?.subjects.filter(
    (item) => !category || item.category_id === category.id,
  )
  return (
    <section className="page-width page-section explore">
      <div className="study-banner">
        {slug ? (
          <Link to="/explore">
            <ArrowLeft size={17} /> Tất cả lĩnh vực
          </Link>
        ) : (
          <p className="eyebrow">KHO ĐỀ THI</p>
        )}
        <h1>{title}</h1>
        <p className="lead">
          {category?.description ||
            subject?.description ||
            'Bắt đầu từ một lĩnh vực bạn quan tâm.'}
        </p>
      </div>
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
          {!slug && !term && <SubjectBrowser {...query.data} />}
          {category && <SubjectLinks subjects={subjects} />}
          <QuizCatalog
            key={category?.id || subject?.id || 'all'}
            search={term}
            taxonomy={query.data}
            categoryId={category?.id || null}
            subjectId={subject?.id || null}
          />
          {!subject &&
            !(category ? subjects : query.data.categories).length && (
              <EmptyState title="Chưa có danh mục">
                Nội dung sẽ xuất hiện khi được công bố.
              </EmptyState>
            )}
        </>
      )}
    </section>
  )
}
