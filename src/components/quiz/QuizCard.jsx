import { Link } from 'react-router-dom'
import { difficulties } from '../../lib/quizTypes'
export function QuizCard({ quiz }) {
  return (
    <article className="quiz-card">
      <p className="eyebrow">
        {quiz.subject_name} · {difficulties[quiz.difficulty]}
      </p>
      <h2>
        <Link to={`/quiz/${quiz.id}`}>{quiz.title}</Link>
      </h2>
      <p>{quiz.description}</p>
      <p>
        {quiz.question_count} câu ·{' '}
        {quiz.duration_seconds
          ? `${Math.round(quiz.duration_seconds / 60)} phút`
          : 'Không giới hạn thời gian'}
      </p>
      <span>Tác giả: {quiz.author_name}</span>
      <Link className="card-link" to={`/quiz/${quiz.id}`}>
        Xem chi tiết →
      </Link>
    </article>
  )
}
