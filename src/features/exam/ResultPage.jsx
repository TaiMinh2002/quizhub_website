import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { ErrorState, Skeleton } from '../../components/feedback/States'
import { QuestionPreview } from '../../components/quiz/QuestionPreview'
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
      <section className="page-width page-section">
        <h1>Bài chưa kết thúc</h1>
        <Link className="button" to={`/attempt/${id}`}>
          Tiếp tục làm bài
        </Link>
      </section>
    )
  return (
    <section className="page-width page-section">
      <p className="eyebrow">KẾT QUẢ · PHIÊN BẢN {result.version_no}</p>
      <h1>{result.title}</h1>
      {result.assignment_id && (
        <p>
          Kết quả bài được giao trong lớp; không tính vào xếp hạng tự luyện.
        </p>
      )}
      <div className="result-summary">
        <strong>
          {Number(result.score_10).toFixed(2)}
          <small> / 10</small>
        </strong>
        <p>
          {result.passed
            ? 'Đạt ngưỡng điểm yêu cầu'
            : 'Chưa đạt ngưỡng điểm yêu cầu'}
        </p>
        <p>
          {result.status === 'expired'
            ? 'Bài đã kết thúc theo hạn hoặc quyền truy cập'
            : 'Đã nộp'}{' '}
          · Thời gian: {result.duration_seconds} giây
        </p>
      </div>
      {result.review_available ? (
        <>
          <div className="quiz-facts">
            <p>Đúng: {result.correct_count}</p>
            <p>Sai: {result.wrong_count}</p>
            <p>Bỏ trống: {result.unanswered_count}</p>
          </div>
          <h2>Xem lại bài</h2>
          {result.items?.map((item, index) => (
            <section key={item.id}>
              <p className="review-outcome">
                {item.is_correct === null
                  ? 'Bỏ trống'
                  : item.is_correct
                    ? 'Đúng'
                    : 'Sai'}{' '}
                · {item.earned_points}/{item.points} điểm · Câu trả lời của bạn:{' '}
                {item.response?.text ??
                  (typeof item.response?.value === 'boolean'
                    ? item.response.value
                      ? 'Đúng'
                      : 'Sai'
                    : item.response?.option_ids
                        ?.map(
                          (id) =>
                            item.options.find((option) => option.id === id)
                              ?.text,
                        )
                        .join(', ') || 'Chưa trả lời')}
              </p>
              <QuestionPreview
                question={item}
                index={index}
                answerLabel="Đáp án và lời giải đã được công bố"
                showAnswer
                group={
                  item.group_id &&
                  result.items[index - 1]?.group_id !== item.group_id
                    ? {
                        ...result.groups.find(
                          (group) => group.id === item.group_id,
                        ),
                        passage_blocks: result.groups.find(
                          (group) => group.id === item.group_id,
                        )?.blocks,
                      }
                    : null
                }
              />
            </section>
          ))}
        </>
      ) : (
        <section className="state">
          <h2>Chỉ hiển thị điểm tổng</h2>
          <p>
            {result.review_policy === 'after_close'
              ? `Lời giải chỉ mở sau ${new Date(result.review_release_at).toLocaleString('vi-VN')}.`
              : 'Đề này chưa cho phép xem chi tiết đáp án.'}
          </p>
          <button
            className="button button-secondary"
            onClick={() => query.refetch()}
          >
            Kiểm tra lại kết quả
          </button>
        </section>
      )}
      <div className="hero-actions">
        <Link className="button" to="/history">
          Lịch sử làm bài
        </Link>
        <Link className="button button-secondary" to="/explore">
          Khám phá đề khác
        </Link>
      </div>
    </section>
  )
}
