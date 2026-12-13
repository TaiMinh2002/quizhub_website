import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useCommunityQuery, useCommunityAction } from './useCommunity'
import { QueryState, Pager } from './QueryState'
import { ReportForm } from './ReportForm'
function ReviewEditor({ quizId, review }) {
  const [rating, setRating] = useState(review?.rating || 5),
    [comment, setComment] = useState(review?.comment || '')
  const action = useCommunityAction()
  return (
    <form
      className="form-panel"
      onSubmit={(e) => {
        e.preventDefault()
        void action.run('upsert_review', {
          p_quiz_id: quizId,
          p_rating: rating,
          p_comment: comment,
        })
      }}
    >
      <h3>Đánh giá của bạn</h3>
      {review?.status === 'hidden' && (
        <p>
          Đánh giá đang bị ẩn bởi kiểm duyệt; chỉnh sửa không tự khôi phục hiển
          thị.
        </p>
      )}
      <label>
        Số sao
        <select
          value={rating}
          onChange={(e) => setRating(Number(e.target.value))}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} sao
            </option>
          ))}
        </select>
      </label>
      <label>
        Nhận xét
        <textarea
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      <div className="hero-actions">
        <button className="button" disabled={action.busy}>
          Lưu đánh giá
        </button>
        {review && (
          <button
            className="button button-secondary"
            type="button"
            disabled={action.busy}
            onClick={() =>
              action.run('delete_my_review', { p_quiz_id: quizId })
            }
          >
            Xóa đánh giá
          </button>
        )}
      </div>
      <p role="status">{action.message}</p>
    </form>
  )
}
export default function QuizCommunity({ quizId, allowReport = true }) {
  const { profile } = useAuth(),
    [page, setPage] = useState(0)
  const active = profile?.status === 'active'
  const engagement = useCommunityQuery(
    'get_my_quiz_engagement',
    { p_quiz_id: quizId },
    active,
  )
  const reviews = useCommunityQuery('list_quiz_reviews', {
    p_quiz_id: quizId,
    p_offset: page * 24,
    p_limit: 24,
  })
  const action = useCommunityAction()
  return (
    <section>
      <h2>Cộng đồng</h2>
      <Link to={`/quiz/${quizId}/leaderboard`}>Bảng xếp hạng</Link>
      {active && (
        <QueryState query={engagement}>
          {(data) => (
            <>
              <p>
                <button
                  className="button button-secondary"
                  disabled={action.busy}
                  onClick={() =>
                    action.run('toggle_favorite', {
                      p_quiz_id: quizId,
                      p_favorite: !data.favorite,
                    })
                  }
                >
                  {data.favorite ? 'Bỏ yêu thích' : 'Yêu thích'}
                </button>
              </p>
              <p role="status">{action.message}</p>
              {data.can_review ? (
                <ReviewEditor
                  key={data.my_review?.id || 'new'}
                  quizId={quizId}
                  review={data.my_review}
                />
              ) : (
                <p>
                  Hoàn thành một lượt làm bài để đánh giá. Tác giả không tự đánh
                  giá đề của mình.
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
            <p>
              {data.average_rating ?? '—'}/5 · {data.rating_count} đánh giá
            </p>
            {!data.items.length && <p>Chưa có đánh giá.</p>}
            {data.items.map((item) => (
              <article className="list-card" key={item.id}>
                <h3>
                  {item.author_name} · {item.rating}/5
                </h3>
                <p className="plain-text">{item.comment}</p>
                {active && allowReport && (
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
