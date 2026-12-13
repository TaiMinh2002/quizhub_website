import { useState } from 'react'
import { Link, useNavigate, useMatch } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getTaxonomy } from '../catalog/api'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import {
  ErrorState,
  Skeleton,
  EmptyState,
} from '../../components/feedback/States'
import { useCreatorAction, useCreatorQuery } from './useCreator'
import { defaultConfig, configSchema } from './schemas'
import { QuizConfigFields } from './QuizConfigFields'
export default function QuizzesPage() {
  const creating = Boolean(useMatch('/creator/quizzes/new'))
  const navigate = useNavigate()
  const [page, setPage] = useState(0),
    [config, setConfig] = useState(defaultConfig),
    [issues, setIssues] = useState([])
  const query = useCreatorQuery(
    ['quizzes', page],
    'list_my_quizzes',
    { p_offset: page * 24, p_limit: 24 },
    !creating,
  )
  const taxonomy = useQuery({ queryKey: ['taxonomy'], queryFn: getTaxonomy })
  const action = useCreatorAction()
  async function create(event) {
    event.preventDefault()
    const parsed = configSchema.safeParse(config)
    if (!parsed.success) {
      setIssues(parsed.error.issues.map((issue) => issue.message))
      return
    }
    const result = await action.run(() =>
      rpc('create_quiz_draft', { p_config: parsed.data }),
    )
    if (result.ok) navigate(`/creator/quizzes/${result.data}/edit`)
  }
  if (creating)
    return (
      <section>
        <Link to="/creator/quizzes">← Đề của tôi</Link>
        <h1>Tạo đề mới</h1>
        <p>
          Bước 1: đặt tên và chọn môn học. Tiếp theo bạn sẽ chọn câu hỏi, cấu
          hình và xem trước.
        </p>
        <form className="form-panel" onSubmit={create}>
          {taxonomy.isError && (
            <ErrorState
              message={errorMessage(taxonomy.error)}
              onRetry={() => taxonomy.refetch()}
            />
          )}
          <QuizConfigFields
            config={config}
            onChange={setConfig}
            subjects={taxonomy.data?.subjects || []}
          />
          {issues.length > 0 && (
            <ul role="alert">
              {issues.map((issue, index) => (
                <li key={index}>{issue}</li>
              ))}
            </ul>
          )}
          <p role="status">{action.message}</p>
          <Button disabled={action.busy || !taxonomy.data}>
            Tạo draft và chọn câu hỏi
          </Button>
        </form>
      </section>
    )
  return (
    <section>
      <h1>Đề thi của tôi</h1>
      <Link className="button" to="/creator/quizzes/new">
        Tạo đề mới
      </Link>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <ErrorState
          message={errorMessage(query.error)}
          onRetry={() => query.refetch()}
        />
      ) : !query.data.length ? (
        <EmptyState title="Chưa có đề thi">
          Tạo đề từ ngân hàng câu hỏi của bạn.
        </EmptyState>
      ) : (
        query.data.map((quiz) => (
          <article className="list-card" key={quiz.id}>
            <h2>
              <Link to={`/creator/quizzes/${quiz.id}/edit`}>{quiz.title}</Link>
            </h2>
            <p>
              {quiz.lifecycle} · {quiz.visibility} · revision {quiz.revision}
            </p>
            <p>
              <Link to={`/creator/quizzes/${quiz.id}/results`}>
                Thống kê và xuất dữ liệu
              </Link>
            </p>
            {quiz.current_version_id && quiz.lifecycle === 'published' && (
              <Link to={`/quiz/${quiz.id}`}>Xem thông tin đã xuất bản</Link>
            )}
          </article>
        ))
      )}
      <div className="hero-actions">
        <Button
          variant="secondary"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          Trang trước
        </Button>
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
