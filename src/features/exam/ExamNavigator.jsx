import { useEffect, useRef } from 'react'
import { Clock3, CloudOff, Flag, Grid2X2, Send, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'

function formatTime(seconds) {
  if (seconds === null) return 'Không giới hạn'
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function revealCurrent(panel) {
  const grid = panel.querySelector('.question-nav')
  const current = grid.querySelector('[aria-current]')
  if (!current || !grid.clientHeight) return
  const offset =
    current.getBoundingClientRect().top - grid.getBoundingClientRect().top
  if (offset < 5 || offset + current.offsetHeight + 5 > grid.clientHeight) {
    grid.scrollTop += offset - (grid.clientHeight - current.offsetHeight) / 2
  }
}

function QuestionMap({ state, counts, navigate }) {
  return (
    <>
      <div className="question-nav">
        {state.payload.items.map(({ id }, index) => {
          const { flagged, response } = state.responses[id]
          return (
            <button
              key={id}
              className={`question-number ${response ? 'answered' : ''}`}
              aria-label={`Câu ${index + 1}, ${response ? 'đã trả lời' : 'chưa trả lời'}${flagged ? ', đánh dấu' : ''}`}
              aria-current={state.currentIndex === index ? 'step' : undefined}
              onClick={() => navigate(index)}
            >
              {index + 1}
              {flagged && <Flag size={14} fill="currentColor" />}
            </button>
          )
        })}
      </div>
      <dl className="question-key">
        <div>
          <dt>
            <span className="answered" />
            Đã trả lời
          </dt>
          <dd>{counts.answered}</dd>
        </div>
        <div>
          <dt>
            <span />
            Chưa trả lời
          </dt>
          <dd>{counts.blank}</dd>
        </div>
        <div>
          <dt>
            <Flag size={15} fill="currentColor" />
            Đánh dấu
          </dt>
          <dd>{counts.flagged}</dd>
        </div>
      </dl>
    </>
  )
}

export function ExamNavigator({
  state,
  counts,
  seconds,
  navigate,
  onSubmit,
  events,
  setEvents,
}) {
  const drawer = useRef(null)
  const desktop = useRef(null)
  useEffect(() => {
    revealCurrent(desktop.current)
  }, [state.currentIndex])
  const total = state.payload.items.length
  const locked =
    state.sync === 'saving' ||
    state.recovery.length > 0 ||
    state.needsResolution ||
    state.ended
  const urgent = seconds !== null && seconds <= 60
  return (
    <aside className="exam-sidebar" aria-label="Điều khiển bài thi">
      <div className="exam-timing">
        <div
          className={`exam-clock ${urgent ? 'urgent' : ''}`}
          role="timer"
          aria-label="Thời gian còn lại"
        >
          <Clock3 size={26} />
          <div>
            <span>Thời gian còn lại</span>
            <strong className={seconds === null ? 'untimed' : undefined}>
              {formatTime(seconds)}
            </strong>
          </div>
        </div>
        <div className="exam-progress">
          <p>
            <strong>
              {counts.answered}/{total}
            </strong>{' '}
            câu đã trả lời
          </p>
          <progress
            value={counts.answered}
            max={total}
            aria-label="Số câu đã trả lời"
          />
        </div>
      </div>
      <div className="desktop-question-nav" ref={desktop}>
        <h2>
          <Grid2X2 size={19} />
          Danh sách câu
        </h2>
        <QuestionMap state={state} counts={counts} navigate={navigate} />
      </div>
      <div className="exam-actions">
        <Button
          className="exam-nav-toggle"
          variant="secondary"
          onClick={() => {
            drawer.current.showModal()
            revealCurrent(drawer.current)
          }}
        >
          <Grid2X2 size={17} />
          Danh sách câu
        </Button>
        <Button disabled={locked || !state.online} onClick={onSubmit}>
          {state.online ? <Send size={17} /> : <CloudOff size={17} />}
          {!state.online
            ? 'Mất mạng'
            : state.submitting
              ? 'Đang nộp…'
              : 'Nộp bài'}
        </Button>
      </div>
      <div className="exam-events">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={events}
            onChange={(event) => setEvents(event.target.checked)}
          />
          Cho phép ghi nhận số lần rời tab/toàn màn hình
        </label>
        <p>
          Chỉ dùng để tham khảo, không tự động trừ điểm hay kết luận gian lận.
        </p>
      </div>
      <dialog
        ref={drawer}
        className="exam-nav-dialog"
        aria-labelledby="exam-nav-title"
      >
        <div className="exam-row">
          <h2 id="exam-nav-title">
            <Grid2X2 size={19} />
            Danh sách câu
          </h2>
          <button
            className="icon-button"
            aria-label="Đóng danh sách câu"
            onClick={() => drawer.current.close()}
          >
            <X size={21} />
          </button>
        </div>
        <QuestionMap
          state={state}
          counts={counts}
          navigate={(index) => {
            drawer.current.close()
            navigate(index)
          }}
        />
      </dialog>
    </aside>
  )
}
