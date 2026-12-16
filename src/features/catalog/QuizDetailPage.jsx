import { lazy, Suspense, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  CirclePlay,
  CloudCheck,
  FileStack,
  Heart,
  Lightbulb,
  LogIn,
  RefreshCw,
  ScrollText,
  Trophy,
  UserRound,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/feedback/States'
import { env } from '../../lib/env'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { QuizMetrics, Schedule } from './QuizMetrics'
import { useAuth } from '../auth/authContext'
import {
  useCommunityAction,
  useCommunityQuery,
} from '../community/useCommunity'
import { startRequestId, clearStartRequest } from '../exam/startRequest'

const QuizLibraryActions = lazy(() =>
  import('../library/QuizLibraryActions').then((module) => ({
    default: module.QuizLibraryActions,
  })),
)
const QuizCommunity = lazy(() => import('../community/QuizCommunity'))
const modes = {
  exam: 'Thi có thời gian',
  practice: 'Luyện tập',
  speaking_practice: 'Luyện nói',
}
const policies = {
  immediate: 'Xem đáp án và lời giải sau khi nộp bài.',
  after_close: 'Đáp án và lời giải được công bố sau khi đề đóng.',
  score_only: 'Chỉ hiển thị điểm tổng, không công bố đáp án.',
}

function QuizOverview({ quiz }) {
  return (
    <>
      <QuizMetrics quiz={quiz} />
      <section className="detail-panel quiz-info">
        <h2>
          <ScrollText />
          Thông tin đề thi
        </h2>
        {quiz.description && <p className="plain-text">{quiz.description}</p>}
        <dl>
          <div>
            <dt>
              <CalendarCheck />
              Mở đề
            </dt>
            <dd>
              <Schedule value={quiz.opens_at} fallback="Không đặt giờ mở" />
            </dd>
          </div>
          <div>
            <dt>
              <CalendarClock />
              Đóng đề
            </dt>
            <dd>
              <Schedule value={quiz.closes_at} fallback="Không đặt giờ đóng" />
            </dd>
          </div>
          <div>
            <dt>
              <Lightbulb />
              Kết quả
            </dt>
            <dd>{policies[quiz.review_policy]}</dd>
          </div>
        </dl>
      </section>
    </>
  )
}

function FavoriteButton({ quizId, favorite }) {
  const action = useCommunityAction()
  return (
    <div className="detail-favorite">
      <p role="status">{action.message}</p>
      <button
        disabled={action.busy}
        aria-pressed={favorite}
        onClick={() =>
          action.run('toggle_favorite', {
            p_quiz_id: quizId,
            p_favorite: !favorite,
          })
        }
      >
        <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
        {favorite ? 'Bỏ yêu thích' : 'Yêu thích'}
      </button>
    </div>
  )
}

function StartPanel({ query, id }) {
  const quiz = query.data
  const auth = useAuth()
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')
  const active = auth.profile?.status === 'active'
  const resume = Boolean(quiz.resumable_attempt_id)
  const available = active && quiz.attempt_available
  const reason = quiz.start_error
  function heading() {
    if (!auth.session) return 'Làm bài thi'
    if (available) return resume ? 'Bạn có bài đang làm' : 'Sẵn sàng làm bài?'
    if (reason === 'QUIZ_NOT_OPEN') return 'Đề chưa mở'
    if (reason === 'QUIZ_CLOSED') return 'Đề đã đóng'
    if (reason === 'ATTEMPT_LIMIT_REACHED') return 'Đã hết lượt làm'
    return 'Chưa thể làm bài'
  }
  async function start() {
    if (starting || !available) return
    if (quiz.mode === 'speaking_practice') {
      navigate(`/quiz/${id}/speaking`)
      return
    }
    if (resume) {
      navigate(`/attempt/${quiz.resumable_attempt_id}`)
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
  return (
    <aside className="quiz-access" aria-label="Vào phòng thi">
      <section className="detail-panel quiz-start">
        {available && (
          <span className="access-badge">
            {resume ? 'Đang làm' : 'Đang mở'}
          </span>
        )}
        <h2>{heading()}</h2>
        <dl>
          <div>
            <dt>Lượt tối đa</dt>
            <dd>{quiz.max_attempts ?? 'Không giới hạn'}</dd>
          </div>
          {active && !resume && quiz.remaining_attempts != null && (
            <div>
              <dt>Số lượt còn lại</dt>
              <dd>{quiz.remaining_attempts}</dd>
            </div>
          )}
          {available && quiz.closes_at && (
            <div>
              <dt>Giờ đóng đề</dt>
              <dd>
                <Schedule value={quiz.closes_at} />
              </dd>
            </div>
          )}
        </dl>
        {!auth.session ? (
          <Link
            className="button"
            to={`/login?returnTo=${encodeURIComponent(`/quiz/${id}`)}`}
          >
            <LogIn size={19} /> Đăng nhập để làm bài
          </Link>
        ) : !active ? (
          <p role="status">
            {errorMessage({
              message:
                auth.profile?.status === 'suspended'
                  ? 'ACCOUNT_SUSPENDED'
                  : 'PROFILE_MISSING',
            })}
          </p>
        ) : available ? (
          <Button disabled={starting || query.isFetching} onClick={start}>
            <CirclePlay size={21} />
            {quiz.mode === 'speaking_practice'
              ? 'Bắt đầu luyện nói'
              : starting
                ? 'Đang mở bài…'
                : resume
                  ? 'Tiếp tục làm bài'
                  : 'Bắt đầu làm bài'}
          </Button>
        ) : (
          <>
            <p role="status">
              {reason
                ? errorMessage({ message: reason })
                : 'Hiện chưa thể mở lượt làm bài mới.'}
            </p>
            {reason === 'ATTEMPT_LIMIT_REACHED' || reason === 'QUIZ_CLOSED' ? (
              <Link to="/history" className="button">
                Lịch sử làm bài <ArrowRight size={17} />
              </Link>
            ) : (
              <Button
                variant="secondary"
                disabled={query.isFetching}
                onClick={() => query.refetch()}
              >
                <RefreshCw size={17} />
                {query.isFetching ? 'Đang kiểm tra…' : 'Kiểm tra lại'}
              </Button>
            )}
          </>
        )}
        {startError && available && <p role="alert">{startError}</p>}
        {(available || !auth.session) && (
          <div className="quiz-notice">
            <CloudCheck size={19} />
            <p>
              Bài làm được lưu tự động.{' '}
              {quiz.duration_seconds || quiz.closes_at
                ? 'Khi hết giờ, đáp án chưa đồng bộ có thể không được tính.'
                : 'Hãy giữ kết nối để lưu đầy đủ đáp án.'}
            </p>
          </div>
        )}
      </section>
      {quiz.leaderboard_enabled !== false && (
        <Link
          to={`/quiz/${id}/leaderboard`}
          className="detail-panel quiz-ranking"
        >
          <Trophy size={20} /> Bảng xếp hạng <ChevronRight size={18} />
        </Link>
      )}
    </aside>
  )
}

function Detail({ query, id }) {
  const { profile } = useAuth()
  const quiz = query.data
  const active = profile?.status === 'active'
  const engagement = useCommunityQuery(
    'get_my_quiz_engagement',
    { p_quiz_id: id },
    active,
  )
  return (
    <section className="page-width quiz-detail">
      <div className="quiz-toolbar">
        <Link to="/explore">
          <ArrowLeft size={17} />
          Khám phá
        </Link>
        {active && engagement.data && (
          <FavoriteButton quizId={id} favorite={engagement.data.favorite} />
        )}
      </div>
      <header className="quiz-cover">
        <div>
          <div className="quiz-subject">
            <span>
              <BookOpen size={17} />
              {quiz.subject_name}
            </span>
            {modes[quiz.mode]}
          </div>
          <h1>{quiz.title}</h1>
          <div className="quiz-byline">
            <span>
              <UserRound size={16} />
              {quiz.author_name}
            </span>
            <span>
              <FileStack size={16} />
              Phiên bản {quiz.version_no}
            </span>
          </div>
        </div>
      </header>
      <div className="detail-columns">
        <div className="detail-main">
          <QuizOverview quiz={quiz} />
          {active && quiz.visibility === 'public' && (
            <Suspense fallback={null}>
              <QuizLibraryActions quizId={id} />
            </Suspense>
          )}
        </div>
        <StartPanel query={query} id={id} />
        <Suspense fallback={<Skeleton />}>
          <QuizCommunity
            quizId={id}
            allowReport={quiz.allow_report}
            engagement={active ? engagement : null}
          />
        </Suspense>
      </div>
    </section>
  )
}

export default function QuizDetailPage() {
  const { id } = useParams()
  const auth = useAuth()
  const user = auth.session?.user.id || 'guest'
  const query = useQuery({
    queryKey: ['quiz-detail', id, user],
    queryFn: () => rpc('get_quiz_detail', { p_quiz_id: id }),
    enabled: env.configured && !auth.loading,
    staleTime: 0,
    refetchOnWindowFocus: true,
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
  return <Detail query={query} id={id} key={id + user} />
}
