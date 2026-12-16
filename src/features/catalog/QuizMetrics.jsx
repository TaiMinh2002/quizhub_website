import {
  ListChecks,
  Clock3,
  ChartNoAxesColumnIncreasing,
  Target,
} from 'lucide-react'
import { difficulties } from '../../lib/quizTypes'

function duration(seconds) {
  if (!seconds) return 'Không giới hạn'
  const minutes = Math.floor(seconds / 60)
  return [minutes && `${minutes} phút`, seconds % 60 && `${seconds % 60} giây`]
    .filter(Boolean)
    .join(' ')
}

export function Schedule({ value, fallback }) {
  if (!value) return fallback
  const date = new Date(value)
  return (
    <time dateTime={value}>
      {date.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: date.getSeconds() ? '2-digit' : undefined,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })}
    </time>
  )
}

export function QuizMetrics({ quiz }) {
  const facts = [
    [ListChecks, 'Số câu', `${quiz.question_count} câu`],
    [Clock3, 'Thời lượng', duration(quiz.duration_seconds)],
    [
      ChartNoAxesColumnIncreasing,
      'Độ khó',
      difficulties[quiz.difficulty] ?? '—',
    ],
    [
      Target,
      'Điểm đạt',
      quiz.passing_score == null ? '—' : `${quiz.passing_score}/10`,
    ],
  ]
  return (
    <dl className="quiz-metrics detail-panel">
      {facts.map(([Icon, label, value]) => (
        <div key={label}>
          <dt>
            <Icon size={22} />
            {label}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
