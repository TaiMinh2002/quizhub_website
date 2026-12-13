import { useState } from 'react'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { useModerationAction } from './useModeration'
export function ModerationAction({ kind, id, status }) {
  const [reason, setReason] = useState(''),
    [confirm, setConfirm] = useState(false),
    action = useModerationAction()
  const next = status === 'visible' ? 'hidden' : 'visible'
  return (
    <form
      className="form-panel"
      onSubmit={(e) => {
        e.preventDefault()
        setConfirm(true)
      }}
    >
      <label>
        Lý do {next === 'hidden' ? 'ẩn' : 'khôi phục'}{' '}
        {kind === 'quiz' ? 'đề' : 'đánh giá'}
        <textarea
          required
          minLength={5}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <button
        className="button button-secondary"
        disabled={action.busy || reason.trim().length < 5}
      >
        {next === 'hidden' ? 'Ẩn nội dung' : 'Khôi phục nội dung'}
      </button>
      <p role="status">{!confirm && action.message}</p>
      <ConfirmDialog
        open={confirm}
        busy={action.busy}
        title={
          next === 'hidden' ? 'Ẩn nội dung này?' : 'Khôi phục nội dung này?'
        }
        onCancel={() => {
          if (!action.busy) setConfirm(false)
        }}
        onConfirm={async () => {
          const r = await action.run(
            kind === 'quiz' ? 'moderate_quiz' : 'moderate_review',
            {
              [kind === 'quiz' ? 'p_quiz_id' : 'p_review_id']: id,
              p_status: next,
              p_reason: reason,
              p_expected_status: status,
            },
          )
          if (r.ok) {
            setConfirm(false)
            setReason('')
          } else if (r.code === 'REVISION_CONFLICT') setConfirm(false)
        }}
      >
        <p>
          {next === 'hidden'
            ? 'Nội dung sẽ ngừng hiển thị công khai. Ẩn đề chặn các lượt đang mở; mở lại không khôi phục lượt đã bị thu hồi.'
            : 'Chỉ khôi phục sau khi kiểm tra nội dung đã phù hợp. Lịch sử xử lý được giữ.'}
        </p>
        <p>{reason}</p>
        {confirm && action.message && <p role="alert">{action.message}</p>}
      </ConfirmDialog>
    </form>
  )
}
