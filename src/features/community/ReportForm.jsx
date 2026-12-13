import { useState } from 'react'
import { useCommunityAction } from './useCommunity'
import { reasons } from './reasons'
export function ReportForm({ quizId, reviewId = null, itemId = null }) {
  const [reason, setReason] = useState('wrong_answer'),
    [details, setDetails] = useState('')
  const action = useCommunityAction()
  return (
    <details className="list-card">
      <summary>Báo cáo nội dung</summary>
      <form
        className="form-panel"
        onSubmit={async (event) => {
          event.preventDefault()
          if (
            await action.run('create_report', {
              p_quiz_id: quizId,
              p_reason: reason,
              p_details: details,
              p_review_id: reviewId,
              p_version_item_id: itemId,
            })
          )
            setDetails('')
        }}
      >
        <label>
          Lý do
          <select value={reason} onChange={(e) => setReason(e.target.value)}>
            {Object.entries(reasons).map(([key, text]) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <label>
          Chi tiết
          <textarea
            maxLength={1000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        </label>
        <button className="button" disabled={action.busy}>
          Gửi báo cáo
        </button>
        <p role="status">{action.message}</p>
      </form>
    </details>
  )
}
