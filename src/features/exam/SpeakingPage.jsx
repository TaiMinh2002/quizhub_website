import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { supabase } from '../../lib/supabase'
import { errorMessage } from '../../lib/errors'
import { ErrorState, Skeleton } from '../../components/feedback/States'
import { PracticeAudio } from './PracticeAudio'

const maxRecordingBytes = 4_000_000
const mimeTypes = ['audio/webm', 'audio/mp4', 'audio/ogg']
const criteria = [
  ['Độ trôi chảy và mạch lạc', 'Các ý nối với nhau rõ ràng và phát triển đủ.'],
  ['Từ vựng', 'Chọn từ phù hợp, biết diễn đạt lại khi cần.'],
  ['Ngữ pháp', 'Dùng nhiều cấu trúc phù hợp và giữ câu dễ hiểu.'],
  ['Phát âm', 'Người nghe hiểu được từ, trọng âm và cách ngắt ý.'],
]

function RecordingPreview({ blob }) {
  const audio = useRef(null)
  useEffect(() => {
    const player = audio.current
    const objectUrl = URL.createObjectURL(blob)
    player.src = objectUrl
    return () => {
      player.removeAttribute('src')
      URL.revokeObjectURL(objectUrl)
    }
  }, [blob])
  return <audio ref={audio} controls aria-label="Nghe lại bản ghi của bạn" />
}

function SpeakingRecording({ task, path, refreshed, busy, setBusy }) {
  const [clip, setClip] = useState(null)
  const [busyLocal, setBusyLocal] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [deadline, setDeadline] = useState(null)
  const [seconds, setSeconds] = useState(0)
  const [kind, setKind] = useState(null)
  const session = useRef(null)
  const mounted = useRef(false)
  const unavailable = busy !== null && busy !== task.position

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const active = session.current
      session.current = null
      if (active?.recorder.state === 'recording') active.recorder.stop()
      active?.stream.getTracks().forEach((track) => track.stop())
    }
  }, [])
  useEffect(() => {
    if (deadline === null) return
    const timer = setInterval(() => {
      const n = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setSeconds(n)
      if (n !== 0) return
      if (
        kind === 'recording' &&
        session.current?.recorder.state === 'recording'
      )
        session.current.recorder.stop()
      clearInterval(timer)
      setDeadline(null)
      setKind(null)
    }, 200)
    return () => clearInterval(timer)
  }, [deadline, kind])

  function countdown(limit, label) {
    setKind(label)
    setSeconds(limit)
    setDeadline(Date.now() + limit * 1000)
  }

  async function record() {
    if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) {
      setError('Trình duyệt cần HTTPS hoặc localhost và quyền sử dụng micrô.')
      return
    }
    const mimeType = mimeTypes.find((type) =>
      MediaRecorder.isTypeSupported(type),
    )
    if (!mimeType) {
      setError('Trình duyệt này chưa hỗ trợ định dạng ghi âm của QuizHub.')
      return
    }
    setBusy(task.position)
    setBusyLocal('opening')
    setError('')
    setNotice('')
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 48_000,
      })
      const chunks = []
      session.current = { recorder, stream }
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data)
      }
      recorder.onerror = () => {
        if (mounted.current) setError('Quá trình ghi âm bị gián đoạn.')
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        if (!mounted.current) return
        session.current = null
        setDeadline(null)
        setKind(null)
        setBusy(null)
        setBusyLocal('')
        const blob = new Blob(chunks, { type: mimeType })
        if (!blob.size || blob.size > maxRecordingBytes) {
          setError('Bản ghi trống hoặc quá lớn. Hãy thử ghi lại.')
          return
        }
        setClip(blob)
        setNotice('Đã ghi âm. Bạn có thể nghe lại trước khi lưu.')
      }
      recorder.start()
      setBusyLocal('recording')
      countdown(task.response_seconds, 'recording')
    } catch {
      stream?.getTracks().forEach((track) => track.stop())
      session.current = null
      if (!mounted.current) return
      setBusy(null)
      setBusyLocal('')
      setError('Không mở được micrô. Hãy kiểm tra thiết bị và quyền của trang.')
    }
  }

  async function store() {
    if (!clip) return
    setBusyLocal('saving')
    setBusy(task.position)
    setError('')
    try {
      const { error: uploadError } = await supabase.storage
        .from('quiz-speaking')
        .upload(path, clip, {
          contentType: clip.type,
          upsert: true,
        })
      if (uploadError) throw uploadError
      setNotice('Đã lưu bản ghi riêng.')
      await refreshed()
    } catch {
      setError('Chưa lưu được bản ghi. Bạn có thể thử lưu lại bản ghi đang mở.')
    } finally {
      setBusy(null)
      setBusyLocal('')
    }
  }

  async function openSaved() {
    setBusyLocal('loading')
    setError('')
    try {
      const { data, error: downloadError } = await supabase.storage
        .from('quiz-speaking')
        .download(path)
      if (downloadError) throw downloadError
      setClip(data)
      setNotice('Đã tải bản ghi đã lưu.')
    } catch {
      setError('Chưa mở được bản ghi đã lưu. Hãy thử lại.')
    } finally {
      setBusyLocal('')
    }
  }

  async function removeSaved() {
    setBusyLocal('deleting')
    setError('')
    try {
      const { error: deleteError } = await supabase.storage
        .from('quiz-speaking')
        .remove([path])
      if (deleteError) throw deleteError
      setClip(null)
      setNotice('Đã xóa bản ghi.')
      await refreshed()
    } catch {
      setError('Chưa xóa được bản ghi. Hãy thử lại.')
    } finally {
      setBusyLocal('')
    }
  }

  return (
    <>
      <div className="result-actions">
        {task.prep_seconds > 0 && (
          <button
            className="button button-secondary"
            disabled={Boolean(busyLocal || unavailable || kind)}
            onClick={() => countdown(task.prep_seconds, 'prep')}
          >
            Bắt đầu chuẩn bị {task.prep_seconds} giây
          </button>
        )}
        {busyLocal === 'recording' ? (
          <button
            className="button"
            onClick={() => session.current?.recorder.stop()}
          >
            Dừng ghi âm
          </button>
        ) : (
          <button
            className="button"
            disabled={Boolean(busyLocal || unavailable || kind === 'prep')}
            onClick={() => void record()}
          >
            {busyLocal === 'opening'
              ? 'Đang mở micrô…'
              : clip || task.recorded
                ? 'Ghi âm lại'
                : 'Ghi âm'}
          </button>
        )}
        {clip && (
          <button
            className="button button-secondary"
            disabled={Boolean(busyLocal || unavailable)}
            onClick={() => void store()}
          >
            {busyLocal === 'saving' ? 'Đang lưu…' : 'Lưu bản ghi'}
          </button>
        )}
        {task.recorded && (
          <>
            <button
              className="button button-secondary"
              disabled={Boolean(busyLocal || unavailable)}
              onClick={() => void openSaved()}
            >
              Mở bản ghi đã lưu
            </button>
            <button
              className="button button-secondary"
              disabled={Boolean(busyLocal || unavailable)}
              onClick={() => void removeSaved()}
            >
              Xóa bản ghi đã lưu
            </button>
          </>
        )}
      </div>
      {kind && (
        <p className="speaking-timer">
          {kind === 'prep' ? 'Chuẩn bị' : 'Đang ghi âm'} · {seconds} giây
        </p>
      )}
      {clip && <RecordingPreview blob={clip} />}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </>
  )
}

export default function SpeakingPage() {
  const { id } = useParams()
  const { profile } = useAuth()
  const [busy, setBusy] = useState(null)
  const [review, setReview] = useState(false)
  const query = useQuery({
    queryKey: ['speaking-practice', profile.id, id],
    queryFn: () => rpc('get_speaking_practice', { p_quiz_id: id }),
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
  const {
    title,
    tasks,
    version_id: version,
    review_available: canReview,
  } = query.data
  return (
    <section className="page-width speaking-practice">
      <Link to={`/quiz/${id}`}>Quay lại đề</Link>
      <h1>{title}</h1>
      <p>
        Nghe câu hỏi, ghi âm rồi lưu từng câu. Chỉ bạn có thể mở bản ghi đã lưu.
      </p>
      <p role="status">
        Đã lưu {tasks.filter((task) => task.recorded).length}/{tasks.length}{' '}
        nhiệm vụ
      </p>
      {tasks.map((task) => (
        <article className="review-card" key={version + ':' + task.position}>
          <h2>
            Phần {task.part} · Câu {task.position}
          </h2>
          <p lang="en">{task.prompt}</p>
          <PracticeAudio
            key={task.prompt_audio}
            path={task.prompt_audio}
            label={`Nghe câu ${task.position}`}
          />
          <p>Thời lượng nói tối đa {task.response_seconds} giây</p>
          <SpeakingRecording
            task={task}
            path={`${profile.id}/${version}/${task.position}`}
            refreshed={query.refetch}
            busy={busy}
            setBusy={setBusy}
          />
          {review && canReview && (
            <details>
              <summary>Xem bài nói tham khảo</summary>
              <p lang="en">{task.sample_answer}</p>
              <p>{task.guidance}</p>
            </details>
          )}
        </article>
      ))}
      <button
        className="button"
        disabled={!canReview || busy !== null}
        onClick={() => setReview(true)}
      >
        Mở hướng dẫn tự đánh giá
      </button>
      {!canReview && <p>Hướng dẫn mở khi bạn đã lưu đủ các nhiệm vụ.</p>}
      {review && canReview && (
        <section className="review-card">
          <h2>Tự đánh giá bài nói</h2>
          <p>
            Nghe lại cả ba phần và ghi một điểm mạnh cùng một điểm cần sửa cho
            mỗi tiêu chí.
          </p>
          <dl>
            {criteria.map(([label, note]) => (
              <div key={label}>
                <dt>
                  <strong>{label}</strong>
                </dt>
                <dd>{note}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </section>
  )
}
