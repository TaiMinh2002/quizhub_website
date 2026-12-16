import { useState } from 'react'
import { MessageSquareText, Star, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { useCommunityQuery, useCommunityAction } from './useCommunity'
import { QueryState, Pager } from './QueryState'
import { ReportForm } from './ReportForm'

const stars = [1, 2, 3, 4, 5]

function ReviewEditor({ quizId, review }) {
  const [rating, setRating] = useState(review?.rating || 5)
  const [comment, setComment] = useState(review?.comment || '')
  const [confirm, setConfirm] = useState(false)
  const action = useCommunityAction()
  return (
    <>
      <form
        className="quiz-review-form"
        onSubmit={(e) => {
          e.preventDefault()
          void action.run('upsert_review', {
            p_quiz_id: quizId,
            p_rating: rating,
            p_comment: comment,
          })
        }}
      >
        <fieldset disabled={action.busy}>
          <legend>Đánh giá của bạn</legend>
          <div className="rating-input">
            {stars.map((n) => (
              <label key={n}>
                <input
                  type="radio"
                  name="rating"
                  aria-label={`${n} sao`}
                  value={n}
                  checked={n === rating}
                  onChange={() => setRating(n)}
                />
                <Star size={24} fill={n <= rating ? 'currentColor' : 'none'} />
              </label>
            ))}
            <span>{rating}/5</span>
          </div>
        </fieldset>
        {review?.status === 'hidden' && (
          <p>
            Kiểm duyệt viên đã ẩn đánh giá này. Chỉnh sửa sẽ không tự khôi phục
            hiển thị.
          </p>
        )}
        <label>
          Nhận xét
          <textarea
            rows={3}
            placeholder="Chia sẻ điều bạn thấy hữu ích hoặc cần cải thiện…"
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </label>
        <div className="rating-actions">
          <button className="button" disabled={action.busy}>
            Lưu đánh giá
          </button>
          {review && (
            <button
              type="button"
              disabled={action.busy}
              onClick={() => setConfirm(true)}
            >
              <Trash2 size={16} /> Xóa đánh giá
            </button>
          )}
          <small>{comment.length}/500</small>
        </div>
        <p role="status">{action.message}</p>
      </form>
      <ConfirmDialog
        open={confirm}
        busy={action.busy}
        title="Xóa đánh giá của bạn?"
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          await action.run('delete_my_review', { p_quiz_id: quizId })
          setConfirm(false)
        }}
      >
        <p>Số sao và nhận xét của bạn sẽ bị xóa khỏi đề thi này.</p>
      </ConfirmDialog>
    </>
  )
}

export default function QuizCommunity({
  quizId,
  allowReport = true,
  engagement,
}) {
  const [page, setPage] = useState(0)
  const reviews = useCommunityQuery('list_quiz_reviews', {
    p_quiz_id: quizId,
    p_offset: page * 24,
    p_limit: 24,
  })
  return (
    <section className="detail-panel quiz-community">
      <div className="rating-heading">
        <h2>
          <MessageSquareText />
          Đánh giá đề thi
        </h2>
        {reviews.data?.rating_count > 0 && (
          <p>
            <Star size={18} fill="currentColor" />
            <strong>{reviews.data.average_rating}/5</strong> ·{' '}
            {reviews.data.rating_count} đánh giá
          </p>
        )}
      </div>
      {engagement && (
        <QueryState query={engagement}>
          {(data) => (
            <>
              {data.can_review ? (
                <ReviewEditor
                  key={data.my_review?.id || 'new'}
                  quizId={quizId}
                  review={data.my_review}
                />
              ) : (
                <p className="rating-hint">
                  Bạn có thể đánh giá sau khi hoàn thành một lượt làm bài, trừ
                  đề do bạn tạo.
                </p>
              )}
              {allowReport && <ReportForm quizId={quizId} />}
            </>
          )}
        </QueryState>
      )}
      <QueryState query={reviews}>
        {(data) => (
          <>
            {!data.items.length && (
              <p className="rating-empty">
                {page ? 'Trang này chưa có nhận xét.' : 'Chưa có đánh giá.'}
              </p>
            )}
            {data.items.map((item) => (
              <article className="learner-review" key={item.id}>
                <div>
                  <span aria-hidden="true">
                    {Array.from(item.author_name)[0]?.toLocaleUpperCase('vi')}
                  </span>
                  <h3>{item.author_name}</h3>
                  <span
                    className="rating-stars"
                    role="img"
                    aria-label={`${item.rating} trên 5 sao`}
                  >
                    {stars.map((n) => (
                      <Star
                        key={n}
                        size={16}
                        fill={n <= item.rating ? 'currentColor' : 'none'}
                      />
                    ))}
                  </span>
                </div>
                {item.comment && <p className="plain-text">{item.comment}</p>}
                {engagement && allowReport && (
                  <ReportForm quizId={quizId} reviewId={item.id} />
                )}
              </article>
            ))}
            <Pager page={page} setPage={setPage} count={data.items.length} />
          </>
        )}
      </QueryState>
    </section>
  )
}
