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
import {
  ArrowLeft,
  ArrowRight,
  CloudCheck,
  CloudOff,
  Eraser,
  FilePenLine,
  Flag,
  RefreshCw,
  CloudUpload,
  BookOpen,
} from 'lucide-react'
import { ExamNavigator } from './ExamNavigator'
import { PracticeAudio } from './PracticeAudio'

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
  const question = useRef(null)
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
    if (state.ended) {
      window.scrollTo(0, 0)
      navigate(`/attempt/${id}/result`, { replace: true })
    }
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
  const responses = Object.values(state.responses)
  const answered = responses.filter((entry) => entry.response !== null).length
  const counts = {
    answered,
    blank: payload.items.length - answered,
    flagged: responses.filter((entry) => entry.flagged).length,
  }
  const last = state.currentIndex === payload.items.length - 1
  const firstBlank = last
    ? payload.items.findIndex(({ id }) => !state.responses[id].response)
    : -1
  const canJump = firstBlank >= 0 && firstBlank !== state.currentIndex
  const SyncIcon =
    state.sync === 'saved' ? CloudCheck : state.online ? CloudUpload : CloudOff
  function navigateQuestion(index) {
    controller.navigate(index)
    requestAnimationFrame(() => {
      const target = question.current
      if (!target) return
      target.focus({ preventScroll: true })
      const top = target.getBoundingClientRect().top
      if (top < 82 || top > window.innerHeight / 2)
        target.scrollIntoView({ block: 'start' })
    })
  }
  const group = payload.groups.find((group) => group.id === item.group_id)
  async function confirmAction() {
    if (confirm === 'submit') await controller.submit()
    else await controller.resolve(confirm === 'keep' ? 'keep' : 'discard', copy)
    setConfirm(null)
  }
  return (
    <section className="page-width exam-page">
      <header className="exam-heading">
        <div className="exam-title">
          <span>
            <FilePenLine size={26} />
          </span>
          <div>
            <p>
              {payload.assignment_id ? 'Bài tập trên lớp' : 'Phòng thi'} · Phiên
              bản {payload.version_no}
            </p>
            <h1>{payload.title}</h1>
          </div>
        </div>
        <div className="exam-sync">
          <p role="status" className={`sync-status sync-${state.sync}`}>
            <SyncIcon size={19} />
            {labels[state.sync]}
          </p>
          <button
            className="icon-button"
            aria-label="Đồng bộ ngay"
            title="Đồng bộ ngay"
            disabled={
              state.sync === 'saving' ||
              state.recovery.length > 0 ||
              state.needsResolution ||
              state.ended
            }
            onClick={() => controller.reconnect()}
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </header>
      {state.error && <p role="alert">{state.error}</p>}
      {state.storageError && <p role="alert">{state.storageError}</p>}
      {state.discarded > 0 && (
        <p role="alert">
          {state.discarded} câu chưa được xác nhận đồng bộ khi hết giờ. Chỉ đáp
          án server nhận đúng hạn được tính.
        </p>
      )}
      {!state.online && (
        <p role="alert">
          Bạn đang ngoại tuyến. Hãy kết nối lại để nộp bài. Chỉ đáp án máy chủ
          nhận được trước khi hết giờ mới được tính.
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
        <article
          className="exam-question"
          ref={question}
          tabIndex={-1}
          aria-labelledby="question-title"
        >
          <div className="exam-row">
            <h2 id="question-title">
              <span>Câu {state.currentIndex + 1}</span> {item.points} điểm
            </h2>
            <button
              className="exam-flag"
              disabled={disabled}
              aria-pressed={value.flagged}
              onClick={() =>
                controller.edit(item.id, value.response, !value.flagged)
              }
            >
              <Flag size={17} fill={value.flagged ? 'currentColor' : 'none'} />
              {value.flagged ? 'Bỏ đánh dấu' : 'Đánh dấu xem lại'}
            </button>
          </div>
          {group && (
            <aside className="passage">
              <h3>
                <BookOpen size={18} /> {group.title}
              </h3>
              <ContentBlocks blocks={group.blocks} />
              {group.audio_path && (
                <PracticeAudio
                  key={group.audio_path}
                  path={group.audio_path}
                  photoPath={group.photo_path}
                  label={group.title}
                />
              )}
            </aside>
          )}
          <ContentBlocks blocks={item.content.blocks} />
          <AnswerInput
            item={item}
            value={value}
            disabled={disabled}
            onChange={(response) =>
              controller.edit(item.id, response, value.flagged)
            }
          />
          <button
            className="clear-answer"
            disabled={disabled || !value.response}
            onClick={() => controller.edit(item.id, null, value.flagged)}
          >
            <Eraser size={16} /> Xóa câu trả lời
          </button>
          <div className="exam-row question-actions">
            <Button
              variant="secondary"
              disabled={state.currentIndex === 0}
              onClick={() => navigateQuestion(state.currentIndex - 1)}
            >
              <ArrowLeft size={17} /> Câu trước
            </Button>
            <Button
              disabled={last && !canJump}
              onClick={() =>
                navigateQuestion(canJump ? firstBlank : state.currentIndex + 1)
              }
            >
              {canJump ? 'Câu còn trống' : 'Câu tiếp'} <ArrowRight size={17} />
            </Button>
          </div>
        </article>
        <ExamNavigator
          state={state}
          counts={counts}
          seconds={
            payload.deadline_at
              ? (seconds ?? remainingSeconds(payload.deadline_at, state.anchor))
              : null
          }
          navigate={navigateQuestion}
          onSubmit={() => setConfirm('submit')}
          events={events}
          setEvents={setEvents}
        />
      </div>
      <ConfirmDialog
        open={Boolean(confirm)}
        busy={state.submitting}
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
        {confirm === 'submit' && (
          <div className="submit-counts">
            <span>
              Chưa trả lời <strong>{counts.blank}</strong>
            </span>
            <span>
              <Flag size={15} /> Đánh dấu <strong>{counts.flagged}</strong>
            </span>
          </div>
        )}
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
