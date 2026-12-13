import { useEffect, useMemo, useState, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useStore } from 'zustand'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { ErrorState, Skeleton } from '../../components/feedback/States'
import { ContentBlocks } from '../../components/quiz/ContentBlocks'
import { ExamController } from './ExamController'
import { remainingSeconds } from './examStore'
import { AnswerInput } from './AnswerInput'
const labels = {
  loading: 'Đang khôi phục…',
  saved: 'Đã lưu trên server',
  pending: 'Có thay đổi chưa đồng bộ',
  saving: 'Đang lưu…',
  offline: 'Mất mạng — chưa đồng bộ',
  error: 'Cần kiểm tra đồng bộ',
  conflict: 'Xung đột giữa các phiên',
  recovery: 'Có bản nháp trên thiết bị',
  'expired-offline': 'Hết giờ khi mất mạng',
  finalized: 'Đã chốt bài',
}
function formatTime(seconds) {
  if (seconds === null) return 'Không giới hạn'
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
export default function AttemptPage() {
  const { id } = useParams(),
    { profile } = useAuth(),
    navigate = useNavigate()
  const controller = useMemo(
    () =>
      new ExamController({ userId: profile.id, attemptId: id, transport: rpc }),
    [profile.id, id],
  )
  const state = useStore(controller.store)
  const [seconds, setSeconds] = useState(null),
    [confirm, setConfirm] = useState(null),
    [copy, setCopy] = useState(''),
    [events, setEvents] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const navDialog = useRef(null)
  useEffect(() => {
    const dialog = navDialog.current
    if (!dialog) return
    if (navOpen && !dialog.open) dialog.showModal()
    if (!navOpen && dialog.open) dialog.close()
  }, [navOpen])
  useEffect(() => {
    void controller.start()
    const online = () => void controller.reconnect()
    const offline = () => controller.set({ online: false, sync: 'offline' })
    const focus = () => void controller.reconnect()
    const visibility = () => {
      if (document.visibilityState === 'visible') void controller.reconnect()
    }
    const interval = setInterval(() => {
      const value = remainingSeconds(
        controller.state.payload?.deadline_at,
        controller.state.anchor,
      )
      setSeconds(value)
      if (value === 0 && !controller.state.ended) controller.expire()
    }, 250)
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    window.addEventListener('focus', focus)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      controller.stop()
      clearInterval(interval)
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
      window.removeEventListener('focus', focus)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [controller])
  useEffect(() => {
    if (state.ended) navigate(`/attempt/${id}/result`, { replace: true })
  }, [state.ended, id, navigate])
  useEffect(() => {
    if (!events) return
    const send = (type) => {
      if (navigator.onLine && !controller.state.ended)
        void rpc('log_attempt_event', {
          p_attempt_id: id,
          p_event_type: type,
        }).catch(() => {})
    }
    const visibility = () => {
      if (document.visibilityState === 'hidden') send('tab_hidden')
    }
    const fullscreen = () => {
      if (!document.fullscreenElement) send('fullscreen_exit')
    }
    document.addEventListener('visibilitychange', visibility)
    document.addEventListener('fullscreenchange', fullscreen)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      document.removeEventListener('fullscreenchange', fullscreen)
    }
  }, [events, id, controller])
  if (state.loading) return <Skeleton />
  if (!state.payload)
    return (
      <ErrorState
        message={
          state.error ||
          'Cần mạng để khôi phục đề. Bản nháp trên thiết bị vẫn được giữ.'
        }
        onRetry={() => controller.start()}
      />
    )
  const payload = state.payload,
    item = payload.items[state.currentIndex],
    value = state.responses[item.id]
  const disabled =
    state.ended ||
    state.submitting ||
    seconds === 0 ||
    controller.expiredLocally ||
    state.recovery.length > 0 ||
    state.needsResolution
  const answered = Object.values(state.responses).filter(
    (value) => value.response !== null,
  ).length
  const group = payload.groups.find((group) => group.id === item.group_id)
  async function confirmAction() {
    if (confirm === 'submit') await controller.submit()
    else await controller.resolve(confirm === 'keep' ? 'keep' : 'discard', copy)
    setConfirm(null)
  }
  return (
    <section className="page-width page-section exam-page">
      <header className="exam-heading">
        <div>
          <p className="eyebrow">
            LƯỢT THI CỦA BẠN · PHIÊN BẢN {payload.version_no}
          </p>
          <h1>{payload.title}</h1>
          <p>
            {answered}/{payload.items.length} câu đã trả lời
          </p>
        </div>
        <Button
          className="exam-nav-toggle"
          variant="secondary"
          onClick={() => setNavOpen(true)}
        >
          Danh sách câu
        </Button>
        <div className="exam-clock" role="timer" aria-label="Thời gian còn lại">
          {formatTime(seconds)}
        </div>
      </header>
      <p role="status" className={`sync-status sync-${state.sync}`}>
        {labels[state.sync]}
      </p>
      {state.error && <p role="alert">{state.error}</p>}
      {state.storageError && <p role="alert">{state.storageError}</p>}
      {state.discarded > 0 && (
        <p role="alert">
          {state.discarded} câu chưa được xác nhận đồng bộ khi hết giờ. Chỉ đáp
          án server nhận đúng hạn được tính.
        </p>
      )}
      {!state.online && (
        <p>
          Mất mạng: bạn có thể tiếp tục trước khi hết giờ. Đáp án trên máy chưa
          được tính nếu server chưa nhận.
        </p>
      )}
      {(state.recovery.length > 0 || state.needsResolution) && (
        <section className="state">
          <h2>
            {state.recovery.length
              ? 'Khôi phục bản nháp?'
              : 'Chọn cách xử lý xung đột'}
          </h2>
          <p>
            Bản đã lưu trên server được giữ nguyên cho đến khi bạn xác nhận. Giữ
            bản trên máy có thể thay thế đáp án đã lưu ở tab khác.
          </p>
          {state.recovery.length > 0 && (
            <label>
              Bản nháp trên thiết bị
              <select
                value={
                  state.recovery.some((record) => record.writer === copy)
                    ? copy
                    : state.recovery[0].writer
                }
                onChange={(event) => setCopy(event.target.value)}
              >
                {state.recovery.map((record, index) => (
                  <option key={record.writer} value={record.writer}>
                    Bản {index + 1} ·{' '}
                    {record.updatedAt
                      ? new Date(record.updatedAt).toLocaleString('vi-VN')
                      : 'Thời điểm chưa rõ'}{' '}
                    · {record.changes.length} câu chưa đồng bộ
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="hero-actions">
            <Button onClick={() => setConfirm('keep')}>
              Giữ thay đổi trên máy
            </Button>
            <Button variant="secondary" onClick={() => setConfirm('discard')}>
              Dùng bản đã lưu trên server
            </Button>
          </div>
        </section>
      )}
      <div className="exam-grid">
        <div>
          {group && (
            <aside className="passage">
              <h2>{group.title}</h2>
              <ContentBlocks blocks={group.blocks} />
            </aside>
          )}
          <article className="question-preview">
            <p className="eyebrow">
              CÂU {state.currentIndex + 1} · {item.points} ĐIỂM
            </p>
            <ContentBlocks blocks={item.content.blocks} />
            <AnswerInput
              item={item}
              value={value}
              disabled={disabled}
              onChange={(response) =>
                controller.edit(item.id, response, value.flagged)
              }
            />
            <div className="hero-actions">
              <Button
                variant="secondary"
                disabled={disabled}
                onClick={() => controller.edit(item.id, null, value.flagged)}
              >
                Xóa câu trả lời
              </Button>
              <Button
                variant="secondary"
                disabled={disabled}
                aria-pressed={value.flagged}
                onClick={() =>
                  controller.edit(item.id, value.response, !value.flagged)
                }
              >
                {value.flagged ? 'Bỏ đánh dấu' : 'Đánh dấu xem lại'}
              </Button>
            </div>
          </article>
          <div className="hero-actions">
            <Button
              variant="secondary"
              disabled={state.currentIndex === 0}
              onClick={() => controller.navigate(state.currentIndex - 1)}
            >
              Câu trước
            </Button>
            <Button
              variant="secondary"
              disabled={state.currentIndex === payload.items.length - 1}
              onClick={() => controller.navigate(state.currentIndex + 1)}
            >
              Câu tiếp
            </Button>
          </div>
        </div>
        <aside className="exam-sidebar">
          <h2>Danh sách câu</h2>
          <div className="desktop-question-nav">
            {' '}
            <div className="question-nav">
              {payload.items.map((entry, index) => (
                <button
                  key={entry.id}
                  className={`question-number ${state.responses[entry.id]?.response ? 'answered' : ''}`}
                  aria-label={`Câu ${index + 1}${state.responses[entry.id]?.flagged ? ' — đánh dấu' : ''}`}
                  aria-current={
                    state.currentIndex === index ? 'step' : undefined
                  }
                  onClick={() => controller.navigate(index)}
                >
                  {index + 1}
                  {state.responses[entry.id]?.flagged ? ' ⚑' : ''}
                </button>
              ))}
            </div>
          </div>
          <p>Ô có dấu ⚑ cần xem lại.</p>
          <Button
            variant="secondary"
            disabled={
              state.sync === 'saving' ||
              state.recovery.length > 0 ||
              state.needsResolution
            }
            onClick={() => controller.reconnect()}
          >
            Đồng bộ ngay
          </Button>
          <Button
            disabled={
              state.sync === 'saving' ||
              state.recovery.length > 0 ||
              state.needsResolution ||
              state.ended
            }
            onClick={() => setConfirm('submit')}
          >
            Nộp bài
          </Button>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={events}
              onChange={(event) => setEvents(event.target.checked)}
            />
            Cho phép ghi nhận số lần rời tab/toàn màn hình
          </label>
          <p className="development-note">
            Sự kiện chỉ mang tính tham khảo; không tự trừ điểm hoặc kết luận
            gian lận.
          </p>
        </aside>
      </div>
      <dialog
        ref={navDialog}
        className="exam-nav-dialog"
        aria-labelledby="exam-nav-title"
        onCancel={() => setNavOpen(false)}
      >
        <h2 id="exam-nav-title">Danh sách câu</h2>{' '}
        <div className="question-nav">
          {payload.items.map((entry, index) => (
            <button
              key={entry.id}
              className={`question-number ${state.responses[entry.id]?.response ? 'answered' : ''}`}
              aria-label={`Câu ${index + 1}${state.responses[entry.id]?.flagged ? ' — đánh dấu' : ''}`}
              aria-current={state.currentIndex === index ? 'step' : undefined}
              onClick={() => {
                controller.navigate(index)
                setNavOpen(false)
              }}
            >
              {index + 1}
              {state.responses[entry.id]?.flagged ? ' ⚑' : ''}
            </button>
          ))}
        </div>
        <Button variant="secondary" onClick={() => setNavOpen(false)}>
          Đóng danh sách câu
        </Button>
      </dialog>
      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm === 'submit'
            ? 'Nộp và chốt bài?'
            : confirm === 'keep'
              ? 'Giữ thay đổi trên máy?'
              : 'Bỏ thay đổi trên máy?'
        }
        onCancel={() => setConfirm(null)}
        onConfirm={confirmAction}
      >
        <p>
          {confirm === 'submit'
            ? `Bạn đã trả lời ${answered}/${payload.items.length} câu. Sau khi chốt không thể sửa đáp án.`
            : confirm === 'keep'
              ? 'Bản nháp được chọn sẽ được gửi với revision mới nhất sau khi tải lại trạng thái server.'
              : 'Các thay đổi trên máy trong lượt này sẽ bị bỏ. Bản đã lưu trên server không thay đổi.'}
        </p>
      </ConfirmDialog>
    </section>
  )
}
