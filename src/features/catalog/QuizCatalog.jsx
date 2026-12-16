import { StudyPaths } from './StudyPaths'
import { useTopics } from './api'
import { SubjectOptions } from './SubjectOptions'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import { QuizCard } from '../../components/quiz/QuizCard'
import {
  ErrorState,
  EmptyState,
  Skeleton,
} from '../../components/feedback/States'
import { difficulties } from '../../lib/quizTypes'
export function QuizCatalog({
  taxonomy,
  search,
  categoryId = null,
  subjectId = null,
}) {
  const [params, setParams] = useSearchParams()
  const [difficulty, setDifficulty] = useState(''),
    [sort, setSort] = useState('newest')
  const category = taxonomy.categories.find(
    (item) => item.slug === params.get('category'),
  )
  const effectiveCategory = subjectId
    ? null
    : categoryId || category?.id || null
  const subject = taxonomy.subjects.find(
    (item) =>
      item.slug === params.get('subject') &&
      (!effectiveCategory || item.category_id === effectiveCategory),
  )
  const effectiveSubject = subjectId || subject?.id || null
  const paths = useQuery({
    queryKey: ['taxonomy', 'study-paths', effectiveSubject],
    enabled: Boolean(effectiveSubject),
    queryFn: () => rpc('get_study_paths', { p_subject_id: effectiveSubject }),
  })
  const topics = useTopics(effectiveSubject)
  const path = paths.data?.find((item) => item.slug === params.get('path'))
  const section = path?.topics.find(
    (item) => item.section === params.get('section'),
  )?.section
  const available = (path?.topics || topics.data || []).filter(
    (item) => !section || item.section === section,
  )
  const topic =
    available.find((item) => item.slug === params.get('topic'))?.id || ''
  function updateParams(values) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }
  function select(nextPath, nextSection, nextTopic) {
    updateParams({
      path: nextPath?.slug,
      section: nextSection,
      topic: nextTopic?.slug,
    })
  }
  function changeSubject(subjectId, category = params.get('category')) {
    updateParams({
      category,
      subject: taxonomy.subjects.find((item) => item.id === subjectId)?.slug,
      path: null,
      section: null,
      topic: null,
    })
  }
  const filters = {
    ...(path && { p_path_id: path.id, p_section: section || null }),
    p_search: search,
    p_category_id: effectiveCategory,
    p_subject_id: effectiveSubject,
    p_topic_id: topic || null,
    p_difficulty: difficulty || null,
    p_sort: sort,
  }
  const browser = effectiveSubject && (
    <>
      {paths.isPending ? (
        <Skeleton />
      ) : paths.isError ? (
        <ErrorState
          message="Chưa tải được lộ trình ôn tập."
          onRetry={() => paths.refetch()}
        />
      ) : paths.data.length ? (
        <StudyPaths
          paths={paths.data}
          path={path}
          section={section}
          topic={topic}
          select={select}
        />
      ) : (
        subjectId &&
        available.length > 0 && (
          <div className="subject-links">
            {available.map((item) => (
              <span key={item.id}>{item.name}</span>
            ))}
          </div>
        )
      )}
      {topics.isError && (
        <ErrorState
          message="Chưa tải được chủ đề."
          onRetry={() => topics.refetch()}
        />
      )}
    </>
  )
  const waiting =
    effectiveSubject &&
    ((params.has('path') && paths.isPending) ||
      (params.has('topic') && !path && topics.isPending))
  return (
    <section className="catalog-section">
      {subjectId && browser}
      <h2>{search ? `Kết quả cho “${search}”` : 'Đề thi đã xuất bản'}</h2>
      <form
        className="search-row"
        onSubmit={(event) => {
          event.preventDefault()
          const term = event.currentTarget.elements.q.value.trim()
          updateParams({ q: term })
        }}
      >
        <label>
          Tìm đề thi
          <input
            type="search"
            placeholder="Tên hoặc mô tả đề thi"
            maxLength={100}
            key={search}
            name="q"
            defaultValue={search}
          />
        </label>
        <Button>Tìm đề</Button>
      </form>
      <div className="field-grid">
        {!categoryId && !subjectId && (
          <label>
            Lĩnh vực
            <select
              value={effectiveCategory || ''}
              onChange={(event) =>
                changeSubject(
                  null,
                  taxonomy.categories.find(
                    (item) => item.id === event.target.value,
                  )?.slug || null,
                )
              }
            >
              <option value="">Tất cả lĩnh vực</option>
              {taxonomy.categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!subjectId && (
          <label>
            Môn học
            <select
              value={effectiveSubject || ''}
              onChange={(event) => changeSubject(event.target.value)}
            >
              <option value="">Tất cả môn</option>
              <SubjectOptions
                taxonomy={taxonomy}
                categoryId={effectiveCategory}
              />
            </select>
          </label>
        )}
        <label>
          Chủ đề
          <select
            value={topic}
            disabled={!effectiveSubject || !available.length}
            onChange={(event) =>
              select(
                path,
                section,
                available.find((item) => item.id === event.target.value),
              )
            }
          >
            <option value="">Tất cả chủ đề</option>
            {available.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Độ khó đề
          <select
            value={difficulty}
            onChange={(event) => setDifficulty(event.target.value)}
          >
            <option value="">Tất cả độ khó</option>
            {Object.entries(difficulties).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sắp xếp
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="title">Tên đề</option>
          </select>
        </label>
      </div>
      {!subjectId && browser}
      {path && (
        <p className="study-match" role="status">
          Đề có câu hỏi liên quan đến{' '}
          <strong>
            {available.find((item) => item.id === topic)?.name ||
              section ||
              path.name}
          </strong>
        </p>
      )}
      {!waiting && (
        <QuizResults key={JSON.stringify(filters)} filters={filters} />
      )}
    </section>
  )
}

function QuizResults({ filters }) {
  const pageSize = 24
  const [page, setPage] = useState(0)
  const query = useQuery({
    queryKey: ['public-quizzes', filters, page],
    queryFn: () =>
      rpc(filters.p_path_id ? 'list_study_quizzes' : 'list_public_quizzes', {
        ...filters,
        p_offset: page * pageSize,
        p_limit: pageSize,
      }),
  })
  return (
    <>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <ErrorState
          message={errorMessage(query.error)}
          onRetry={() => query.refetch()}
        />
      ) : !query.data.length ? (
        <EmptyState title="Chưa có đề phù hợp">
          Thay đổi bộ lọc hoặc quay lại khi có đề mới.
        </EmptyState>
      ) : (
        <div className="feature-grid">
          {query.data.map((quiz) => (
            <QuizCard key={quiz.id} quiz={quiz} />
          ))}
        </div>
      )}
      {(page > 0 || query.data?.length === pageSize) && (
        <div className="hero-actions">
          <Button
            variant="secondary"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Trang trước
          </Button>
          <span aria-live="polite">Trang {page + 1}</span>
          <Button
            variant="secondary"
            disabled={!query.data || query.data.length < pageSize}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </Button>
        </div>
      )}
    </>
  )
}
