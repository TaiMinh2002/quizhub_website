import { StructuredAnswerSummary } from '../../components/quiz/StructuredAnswer'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarDays,
  Check,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock3,
  Compass,
  FileCheck2,
  History,
  Lightbulb,
  ListChecks,
  LockKeyhole,
  RefreshCw,
  School,
  X,
} from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { ErrorState, Skeleton } from '../../components/feedback/States'
import { ContentBlocks } from '../../components/quiz/ContentBlocks'
import { ListeningTranscript, PracticeAudio } from './PracticeAudio'

const outcomes = {
  all: { label: 'Tất cả', icon: ListChecks },
  correct: { label: 'Đúng', icon: CircleCheck },
  wrong: { label: 'Sai', icon: CircleX },
  unanswered: { label: 'Bỏ trống', icon: CircleMinus },
}

function outcomeOf(item) {
  return item.is_correct == null
    ? 'unanswered'
    : item.is_correct
      ? 'correct'
      : 'wrong'
}

function duration(seconds) {
  if (seconds == null) return '—'
  const minutes = Math.floor(seconds / 60)
  return [
    minutes && `${minutes} phút`,
    (!minutes || seconds % 60) && `${seconds % 60} giây`,
  ]
    .filter(Boolean)
    .join(' ')
}

function ScoreHeader({ result }) {
  const finished = result.submitted_at || result.finalized_at
  return (
    <header className="score-header" data-passed={result.passed}>
      <div className="score-ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="54" />
          {result.score_10 > 0 && (
            <circle
              cx="60"
              cy="60"
              r="54"
              pathLength="10"
              strokeDasharray={`${result.score_10} 10`}
            />
          )}
        </svg>
        <strong>{Number(result.score_10).toFixed(2)}</strong>
        <small>/ 10 điểm</small>
      </div>
      <div className="score-title">
        <p>
          <FileCheck2 size={17} /> Kết quả làm bài · Phiên bản{' '}
          {result.version_no}
        </p>
        <h1>{result.title}</h1>
        <span className="score-outcome">
          {result.passed ? <Award size={17} /> : <BookOpenCheck size={17} />}
          {result.passed ? 'Đạt yêu cầu' : 'Chưa đạt yêu cầu'}
        </span>
      </div>
      <div className="score-meta">
        <span>
          <Clock3 size={17} /> {duration(result.duration_seconds)}
        </span>
        <span>
          <CalendarDays size={17} />
          {result.status === 'expired'
            ? 'Đã kết thúc theo hạn hoặc quyền truy cập'
            : 'Đã nộp'}
          {finished &&
            ' · ' +
              new Date(finished).toLocaleString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              })}
        </span>
      </div>
    </header>
  )
}

function ReviewAnswers({ item }) {
  const key = item.answer_key
  if (item.type === 'ordering' || item.type === 'matching')
    return (
      <div className="review-pair">
        <div>
          <h4>Câu trả lời của bạn</h4>
          <StructuredAnswerSummary item={item} answer={item.response} />
        </div>
        <div>
          <h4>Đáp án đúng</h4>
          <StructuredAnswerSummary item={item} answer={key} />
        </div>
      </div>
    )
  if (item.options?.length)
    return (
      <ul className="review-options">
        {item.options.map((option, index) => {
          const selected = item.response?.option_ids?.includes(option.id)
          const correct = key?.option_ids?.includes(option.id)
          return (
            <li
              key={option.id}
              data-outcome={
                correct ? 'correct' : selected ? 'wrong' : undefined
              }
            >
              <b className="option-letter">{String.fromCharCode(65 + index)}</b>
              <span>{option.text}</span>
              {(selected || correct) && (
                <strong>
                  {correct ? <Check size={17} /> : <X size={17} />}
                  {selected
                    ? correct
                      ? 'Bạn chọn đúng'
                      : 'Bạn chọn sai'
                    : item.type === 'multiple_choice' && selected === false
                      ? 'Đáp án còn thiếu'
                      : 'Đáp án đúng'}
                </strong>
              )}
            </li>
          )
        })}
      </ul>
    )
  const booleanLabel = (value) =>
    value == null ? null : value ? 'Đúng' : 'Sai'
  return (
    <dl className="review-pair">
      <div data-outcome={outcomeOf(item)}>
        <dt>Câu trả lời của bạn</dt>
        <dd>
          {item.response?.text ??
            booleanLabel(item.response?.value) ??
            'Chưa trả lời'}
        </dd>
      </div>
      <div data-outcome="correct">
        <dt>Đáp án đúng</dt>
        <dd>{key?.accepted?.join(' / ') ?? booleanLabel(key?.value) ?? '—'}</dd>
      </div>
    </dl>
  )
}

function ReviewCard({ item, number, group, teacherComment }) {
  const outcome = outcomeOf(item)
  const { label, icon: Icon } = outcomes[outcome]
  return (
    <article className="review-card">
      <div className="exam-row">
        <h3>
          Câu {number}
          <span data-outcome={outcome}>
            <Icon size={16} />
            {label}
          </span>
        </h3>
        <strong>
          {item.earned_points}/{item.points} điểm
        </strong>
      </div>
      {group && (
        <aside className="passage">
          <h4>{group.title}</h4>
          <ContentBlocks blocks={group.blocks} />
          {group.audio_path && (
            <PracticeAudio
              path={group.audio_path}
              photoPath={group.photo_path}
              label={group.title}
            />
          )}
          <ListeningTranscript group={group} />
        </aside>
      )}
      <ContentBlocks blocks={item.content.blocks} />
      <ReviewAnswers item={item} />
      {teacherComment && (
        <aside className="teacher-feedback">
          <h4>Nhận xét của giáo viên</h4>
          <p>{teacherComment}</p>
        </aside>
      )}
      {item.explanation?.length > 0 && (
        <details>
          <summary>
            <Lightbulb size={18} /> Xem lời giải
          </summary>
          <ContentBlocks blocks={item.explanation} />
        </details>
      )}
    </article>
  )
}

function Review({ result }) {
  const [filter, setFilter] = useState('all')
  const items = result.items ?? []
  const visible = items
    .map((item, index) => ({ item, number: index + 1 }))
    .filter(({ item }) => filter === 'all' || outcomeOf(item) === filter)
  return (
    <section className="result-review">
      <div className="exam-row">
        <h2>
          <BookOpenCheck size={23} />
          Xem lại bài
        </h2>
        <p role="status">
          {visible.length}/{items.length} câu hỏi
        </p>
      </div>
      <div role="group" aria-label="Lọc câu hỏi" className="review-filters">
        {Object.entries(outcomes).map(([value, { label, icon: Icon }]) => (
          <button
            key={value}
            data-outcome={value}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            <Icon size={20} />
            <span>
              {label}:{' '}
              {value === 'all' ? items.length : result[value + '_count']}
            </span>
          </button>
        ))}
      </div>
      {visible.length === 0 && (
        <div className="result-note">
          <p>Không có câu hỏi nào trong nhóm này.</p>
          <button
            className="button button-secondary"
            onClick={() => setFilter('all')}
          >
            Xem tất cả câu hỏi
          </button>
        </div>
      )}
      {visible.map(({ item, number }, index) => (
        <ReviewCard
          key={item.id}
          item={item}
          number={number}
          teacherComment={result.teacher_feedback?.item_comments?.[item.id]}
          group={
            item.group_id && visible[index - 1]?.item.group_id !== item.group_id
              ? result.groups?.find((group) => group.id === item.group_id)
              : null
          }
        />
      ))}
    </section>
  )
}

export default function ResultPage() {
  const { id } = useParams(),
    { profile } = useAuth()
  const query = useQuery({
    queryKey: ['attempt-result', profile.id, id],
    queryFn: () => rpc('get_attempt_result', { p_attempt_id: id }),
    retry: 1,
    staleTime: 0,
  })
  if (query.isPending) return <Skeleton />
  if (query.isError)
    return (
      <ErrorState
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    )
  const result = query.data
  if (result.status === 'in_progress')
    return (
      <section className="page-width result-page">
        <div className="result-note">
          <Clock3 size={32} />
          <h1>Bài chưa kết thúc</h1>
          <p>{result.title}</p>
          <Link className="button" to={`/attempt/${id}`}>
            Tiếp tục làm bài <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    )
  return (
    <section className="page-width result-page">
      <ScoreHeader result={result} />
      {result.assignment_id && (
        <p className="class-result">
          Bài được giao trong lớp không tính vào xếp hạng tự luyện.
        </p>
      )}
      <div className="result-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={() => window.print()}
        >
          In / lưu PDF
        </button>
        <Link className="button button-secondary" to="/history">
          <History size={17} /> Lịch sử làm bài
        </Link>
        {result.assignment_id ? (
          <Link
            className="button"
            to={result.class_id ? `/classes/${result.class_id}` : '/classes'}
          >
            <School size={17} />
            Về lớp học
          </Link>
        ) : (
          <Link className="button" to="/explore">
            <Compass size={17} /> Khám phá đề khác
          </Link>
        )}
      </div>
      {result.review_available && result.teacher_feedback?.general_comment && (
        <section className="result-note teacher-feedback">
          <h2>Nhận xét chung của giáo viên</h2>
          <p>{result.teacher_feedback.general_comment}</p>
        </section>
      )}
      {result.review_available ? (
        <Review result={result} key={id} />
      ) : (
        <section className="result-note">
          <LockKeyhole size={28} />
          <h2>Chỉ hiển thị điểm tổng</h2>
          <p>
            {result.review_policy === 'after_close' && result.review_release_at
              ? `Lời giải chỉ mở sau ${new Date(result.review_release_at).toLocaleString('vi-VN')}.`
              : 'Đề này chưa cho phép xem chi tiết đáp án.'}
          </p>
          <button
            className="button button-secondary"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
          >
            <RefreshCw size={16} />{' '}
            {query.isFetching ? 'Đang kiểm tra…' : 'Kiểm tra lại kết quả'}
          </button>
        </section>
      )}
    </section>
  )
}
