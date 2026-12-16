import { useState } from 'react'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { Schedule } from '../../features/catalog/QuizMetrics'
import { SubmissionQuestions } from './SubmissionQuestions'

const emptyFeedback = { revision: 0, general_comment: '', item_comments: {} }
const feedbackRelease = {
  immediate: 'Học sinh xem được nhận xét trong kết quả sau khi bạn lưu.',
  after_close:
    'Học sinh xem được nhận xét khi đến giờ công bố chi tiết kết quả.',
  score_only:
    'Đề đang cài chỉ hiện điểm tổng. Nhận xét lưu trong bài nộp của giáo viên.',
}

export function SubmissionFeedbackEditor({ data, params, refresh, saveRpc }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState(data.feedback ?? emptyFeedback)
  const [general, setGeneral] = useState(saved.general_comment)
  const [comments, setComments] = useState(saved.item_comments)
  const cleanGeneral = general.trim()
  const cleanComments = Object.fromEntries(
    data.items
      .map((item) => [item.id, comments[item.id]?.trim() ?? ''])
      .filter(([, text]) => text),
  )
  const dirty =
    cleanGeneral !== saved.general_comment ||
    Object.keys(cleanComments).length !==
      Object.keys(saved.item_comments).length ||
    Object.entries(cleanComments).some(
      ([id, text]) => saved.item_comments[id] !== text,
    )

  function applyFeedback(feedback) {
    setSaved(feedback)
    setGeneral(feedback.general_comment)
    setComments(feedback.item_comments)
  }

  async function save(event) {
    event.preventDefault()
    if (!dirty || busy) return
    setBusy(true)
    setMessage('')
    try {
      const revision = await rpc(saveRpc, {
        ...params,
        p_expected_revision: saved.revision,
        p_general_comment: cleanGeneral,
        p_item_comments: cleanComments,
      })
      applyFeedback({
        revision,
        general_comment: cleanGeneral,
        item_comments: cleanComments,
      })
      setMessage('Đã lưu nhận xét.')
      await refresh()
    } catch (error) {
      setMessage(errorMessage(error))
      if (error?.message === 'REVISION_CONFLICT') await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function reload() {
    const result = await refresh()
    if (result.isSuccess) {
      applyFeedback(result.data.feedback ?? emptyFeedback)
      setMessage('Đã tải lại nhận xét.')
    }
  }
  return (
    <>
      <header className="study-panel">
        <h1>Bài nộp của {data.student_name}</h1>
        <p>
          {data.assignment_title ?? data.title} · Phiên bản {data.version_no}
        </p>
        <p>
          Tổng điểm <strong>{data.score_10}/10</strong>{' '}
          <span>
            ({data.raw_score}/{data.max_score} điểm từng câu)
          </span>
        </p>
        <p>
          Nộp lúc <Schedule value={data.submitted_at} />
        </p>
      </header>
      <form onSubmit={save} className="submission-feedback">
        <fieldset className="study-panel submission-general" disabled={busy}>
          <legend>Nhận xét chung</legend>
          <label>
            Nhận xét chung cho bài nộp
            <textarea
              rows={3}
              maxLength={2000}
              value={general}
              onChange={(event) => setGeneral(event.target.value)}
            />
          </label>
          <p>{feedbackRelease[data.review_policy]}</p>
        </fieldset>
        <SubmissionQuestions
          data={data}
          renderExtra={(item, index) => (
            <label>
              Nhận xét câu {index + 1}
              <textarea
                rows={2}
                maxLength={1000}
                value={comments[item.id] ?? ''}
                onChange={(event) => {
                  const text = event.target.value
                  setComments((current) => ({
                    ...current,
                    [item.id]: text,
                  }))
                }}
                disabled={busy}
              />
            </label>
          )}
        />
        <div className="submission-feedback-actions">
          <button className="button" disabled={!dirty || busy}>
            {busy ? 'Đang lưu…' : 'Lưu nhận xét'}
          </button>
          {(data.feedback?.revision ?? 0) !== saved.revision && (
            <button
              type="button"
              className="button button-secondary"
              onClick={reload}
              disabled={busy}
            >
              Dùng nhận xét mới trên máy chủ
            </button>
          )}
          <p role="status">
            {message || (dirty ? 'Có nhận xét chưa lưu' : '')}
          </p>
        </div>
      </form>
    </>
  )
}
