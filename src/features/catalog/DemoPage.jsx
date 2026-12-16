import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { AnswerInput } from '../exam/AnswerInput'

// Original public questions. This page has no connection to the exam engine.
const questions = [
  {
    id: 'demo-math',
    subject: 'Toán học',
    prompt:
      'Một cuốn sách giá 80.000 đồng được giảm 25%. Giá sau khi giảm là bao nhiêu?',
    type: 'single_choice',
    options: [
      { id: '50', text: '50.000 đồng' },
      { id: '60', text: '60.000 đồng' },
      { id: '65', text: '65.000 đồng' },
    ],
    isCorrect: (answer) => answer.option_ids[0] === '60',
    explanation: '25% của 80.000 đồng là 20.000 đồng. Giá còn 60.000 đồng.',
  },
  {
    id: 'demo-english',
    subject: 'Tiếng Anh',
    prompt:
      'Chọn từ đúng để điền vào câu “My sister ___ to school by bus every day.”',
    type: 'single_choice',
    options: [
      { id: 'go', text: 'go' },
      { id: 'going', text: 'going' },
      { id: 'goes', text: 'goes' },
    ],
    isCorrect: (answer) => answer.option_ids[0] === 'goes',
    explanation:
      'Đáp án là “goes”. Chủ ngữ ngôi thứ ba số ít dùng dạng “goes” ở hiện tại đơn.',
  },
  {
    id: 'demo-geography',
    subject: 'Địa lý',
    prompt: 'Đường Xích đạo chia Trái Đất thành bán cầu Bắc và bán cầu Nam.',
    type: 'true_false',
    isCorrect: (answer) => answer.value === true,
    explanation: 'Đáp án là Đúng. Đường Xích đạo nằm ở vĩ độ 0°.',
  },
  {
    id: 'demo-informatics',
    subject: 'Tin học',
    prompt: 'Hệ đếm nhị phân sử dụng những chữ số nào?',
    type: 'multiple_choice',
    options: [
      { id: '0', text: '0' },
      { id: '1', text: '1' },
      { id: '2', text: '2' },
    ],
    isCorrect: ({ option_ids: ids }) =>
      ids.length === 2 && ids.includes('0') && ids.includes('1'),
    explanation: 'Đáp án là 0 và 1. Đây là hai chữ số của hệ đếm cơ số hai.',
  },
]

export default function DemoPage() {
  const [answers, setAnswers] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const results = questions.map((question) => {
    const response = answers[question.id]
    return response ? question.isCorrect(response) : null
  })
  const answeredCount = results.filter((result) => result !== null).length
  const score = results.filter((result) => result === true).length

  return (
    <section className="page-width page-section">
      <h1>Làm bài thử</h1>
      <p>Thử 4 câu thuộc 4 môn học. Điểm chỉ hiển thị trên trang này.</p>
      <form
        className="result-review"
        onSubmit={(event) => {
          event.preventDefault()
          setSubmitted(true)
        }}
      >
        {questions.map((question, index) => (
          <article key={question.id} className="review-card">
            <h2>
              Câu {index + 1} · {question.subject}
            </h2>
            <p>{question.prompt}</p>
            <AnswerInput
              item={question}
              value={{ response: answers[question.id] }}
              onChange={(response) =>
                setAnswers((previous) => ({
                  ...previous,
                  [question.id]: response,
                }))
              }
              disabled={submitted}
            />
            {submitted && (
              <p>
                <strong>
                  {results[index] === null
                    ? 'Bỏ trống'
                    : results[index]
                      ? 'Đúng'
                      : 'Sai'}
                </strong>{' '}
                {question.explanation}
              </p>
            )}
          </article>
        ))}
        {submitted ? (
          <div>
            <p role="status">
              Kết quả bài thử {score}/{questions.length} câu đúng.
            </p>
            <div className="hero-actions">
              <Button
                type="button"
                onClick={() => {
                  setAnswers({})
                  setSubmitted(false)
                }}
              >
                Làm lại
              </Button>
              <Link className="button button-secondary" to="/explore">
                Khám phá kho đề
              </Link>
            </div>
          </div>
        ) : (
          <div>
            <p role="status">
              Đã trả lời {answeredCount}/{questions.length} câu.
            </p>
            <Button type="submit" disabled={!answeredCount}>
              Nộp bài thử
            </Button>
          </div>
        )}
      </form>
    </section>
  )
}
