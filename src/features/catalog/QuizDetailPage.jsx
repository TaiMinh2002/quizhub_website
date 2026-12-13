import { lazy, Suspense, useState } from 'react'
import { startRequestId, clearStartRequest } from '../exam/startRequest'
import { Button } from '../../components/ui/Button'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/authContext'
import { env } from '../../lib/env'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/feedback/States'
import { difficulties } from '../../lib/quizTypes'
const QuizCommunity = lazy(() => import('../community/QuizCommunity'))
export default function QuizDetailPage() {
  const { id } = useParams(),
    auth = useAuth(),
    navigate = useNavigate()
  const [starting, setStarting] = useState(false),
    [startError, setStartError] = useState('')
  const query = useQuery({
    queryKey: ['quiz-detail', id, auth.session?.user.id || 'guest'],
    queryFn: () => rpc('get_quiz_detail', { p_quiz_id: id }),
    enabled: env.configured && !auth.loading,
  })
  if (!env.configured)
    return (
      <EmptyState title="Nội dung chưa sẵn sàng">
        Kết nối dữ liệu đang được thiết lập.
      </EmptyState>
    )
  if (query.isPending || auth.loading) return <Skeleton />
  if (query.isError)
    return (
      <ErrorState
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    )
  async function start() {
    if (starting || !auth.profile) return
    if (query.data.resumable_attempt_id) {
      navigate(`/attempt/${query.data.resumable_attempt_id}`)
      return
    }
    setStarting(true)
    setStartError('')
    try {
      const result = await rpc('start_attempt', {
        p_quiz_id: id,
        p_client_request_id: startRequestId(auth.profile.id, id),
        p_assignment_id: null,
      })
      if (result.ok === false) {
        setStartError(errorMessage({ message: result.error }))
        await query.refetch()
        return
      }
      clearStartRequest(auth.profile.id, id)
      navigate(
        `/attempt/${result.attempt_id}${result.status === 'in_progress' ? '' : '/result'}`,
      )
    } catch (error) {
      setStartError(errorMessage(error))
    } finally {
      setStarting(false)
    }
  }
  const quiz = query.data
  const date = (value) =>
    value ? new Date(value).toLocaleString('vi-VN') : 'Không đặt'
  return (
    <section className="page-width page-section">
      <Link to="/explore">← Khám phá</Link>
      <p className="eyebrow">
        {quiz.subject_name} · VERSION {quiz.version_no}
      </p>
      <h1>{quiz.title}</h1>
      <p className="lead">{quiz.description}</p>
      <dl className="quiz-facts">
        <div>
          <dt>Số câu</dt>
          <dd>{quiz.question_count}</dd>
        </div>
        <div>
          <dt>Độ khó</dt>
          <dd>{difficulties[quiz.difficulty]}</dd>
        </div>
        <div>
          <dt>Thời lượng</dt>
          <dd>
            {quiz.duration_seconds
              ? `${quiz.duration_seconds} giây`
              : 'Không giới hạn'}
          </dd>
        </div>
        <div>
          <dt>Lượt tối đa</dt>
          <dd>{quiz.max_attempts ?? 'Không giới hạn'}</dd>
        </div>
        <div>
          <dt>Mở lúc</dt>
          <dd>{date(quiz.opens_at)}</dd>
        </div>
        <div>
          <dt>Đóng lúc</dt>
          <dd>{date(quiz.closes_at)}</dd>
        </div>
        <div>
          <dt>Lời giải</dt>
          <dd>
            {
              {
                immediate: 'Sau khi nộp',
                after_close: 'Sau thời điểm đóng chung',
                score_only: 'Chỉ điểm tổng',
              }[quiz.review_policy]
            }
          </dd>
        </div>
        <div>
          <dt>Tác giả</dt>
          <dd>{quiz.author_name}</dd>
        </div>
      </dl>
      <section className="state">
        <h2>
          {quiz.resumable_attempt_id
            ? 'Bạn có bài đang làm'
            : 'Sẵn sàng làm bài?'}
        </h2>
        <p>
          Thời gian và điểm được kiểm tra trên server. Khi mất mạng, đáp án chưa
          đồng bộ có thể không được tính nếu hết hạn.
        </p>
        {quiz.remaining_attempts !== null &&
          quiz.remaining_attempts !== undefined && (
            <p>Số lượt còn lại: {quiz.remaining_attempts}</p>
          )}
        {quiz.start_error && auth.session && (
          <p role="status">{errorMessage({ message: quiz.start_error })}</p>
        )}
        {auth.profile?.status === 'active' && (
          <Button
            disabled={starting || !quiz.attempt_available}
            onClick={start}
          >
            {starting
              ? 'Đang mở bài…'
              : quiz.resumable_attempt_id
                ? 'Tiếp tục làm bài'
                : 'Bắt đầu làm bài'}
          </Button>
        )}
        {startError && <p role="alert">{startError}</p>}
      </section>
      <Suspense fallback={<Skeleton />}>
        <QuizCommunity quizId={id} allowReport={quiz.allow_report} />
      </Suspense>
      {!auth.session && (
        <Link
          className="button"
          to={`/login?returnTo=${encodeURIComponent(`/quiz/${id}`)}`}
        >
          Đăng nhập
        </Link>
      )}
    </section>
  )
}
