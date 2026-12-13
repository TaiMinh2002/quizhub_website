import { useState } from 'react'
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
export function QuizCatalog({ taxonomy, categoryId = null, subjectId = null }) {
  const [input, setInput] = useState(''),
    [search, setSearch] = useState(''),
    [page, setPage] = useState(0),
    [category, setCategory] = useState(''),
    [subject, setSubject] = useState(''),
    [topic, setTopic] = useState(''),
    [difficulty, setDifficulty] = useState(''),
    [sort, setSort] = useState('newest')
  const effectiveCategory = categoryId || category || null,
    effectiveSubject = subjectId || subject || null
  const query = useQuery({
    queryKey: [
      'public-quizzes',
      search,
      page,
      effectiveCategory,
      effectiveSubject,
      topic,
      difficulty,
      sort,
    ],
    queryFn: () =>
      rpc('list_public_quizzes', {
        p_search: search,
        p_category_id: effectiveCategory,
        p_subject_id: effectiveSubject,
        p_topic_id: topic || null,
        p_difficulty: difficulty || null,
        p_sort: sort,
        p_offset: page * 24,
        p_limit: 24,
      }),
  })
  return (
    <section className="catalog-section">
      <h2>Đề thi đã xuất bản</h2>
      <form
        className="search-row"
        onSubmit={(event) => {
          event.preventDefault()
          setSearch(input.trim())
          setPage(0)
        }}
      >
        <label>
          Tìm đề thi
          <input
            maxLength={100}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
        </label>
        <Button>Tìm đề</Button>
      </form>
      <div className="field-grid">
        {!categoryId && !subjectId && (
          <label>
            Lĩnh vực
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value)
                setSubject('')
                setTopic('')
                setPage(0)
              }}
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
              value={subject}
              onChange={(event) => {
                setSubject(event.target.value)
                setTopic('')
                setPage(0)
              }}
            >
              <option value="">Tất cả môn</option>
              {taxonomy.subjects
                .filter(
                  (item) =>
                    !effectiveCategory ||
                    item.category_id === effectiveCategory,
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          Chủ đề
          <select
            value={topic}
            disabled={!effectiveSubject}
            onChange={(event) => {
              setTopic(event.target.value)
              setPage(0)
            }}
          >
            <option value="">Tất cả chủ đề</option>
            {taxonomy.topics
              .filter((item) => item.subject_id === effectiveSubject)
              .map((item) => (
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
            onChange={(event) => {
              setDifficulty(event.target.value)
              setPage(0)
            }}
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
            onChange={(event) => {
              setSort(event.target.value)
              setPage(0)
            }}
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="title">Tên đề</option>
          </select>
        </label>
      </div>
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
          disabled={!query.data || query.data.length < 24}
          onClick={() => setPage(page + 1)}
        >
          Trang sau
        </Button>
      </div>
    </section>
  )
}
