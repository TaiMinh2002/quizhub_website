import { useState } from 'react'
import { supabase } from '../../lib/supabase'

export function PracticeAudio({ path, photoPath, label = 'Phát audio' }) {
  const [retry, setRetry] = useState(0)
  const [failed, setFailed] = useState(false)
  if (!supabase || !/^pilot\/[a-z0-9-]+\.m4a$/.test(path ?? '')) return null
  const media = supabase.storage.from('quiz-listening')
  const { data } = media.getPublicUrl(path)
  const photo = /^pilot\/[a-z0-9-]+\.jpg$/.test(photoPath ?? '')
    ? media.getPublicUrl(photoPath).data.publicUrl
    : null
  return (
    <div className="practice-audio">
      {photo && <img src={photo} alt="Ảnh dùng cho câu hỏi nghe" />}
      <small>Giọng tổng hợp</small>
      <audio
        key={retry}
        controls
        preload="metadata"
        src={data.publicUrl}
        aria-label={label}
        onError={() => setFailed(true)}
      />
      {failed && (
        <p role="status">
          Không tải được audio.{' '}
          <button
            className="button button-secondary"
            type="button"
            onClick={() => {
              setFailed(false)
              setRetry(retry + 1)
            }}
          >
            Tải lại audio
          </button>
        </p>
      )}
    </div>
  )
}

export function ListeningTranscript({ group }) {
  if (!group?.transcript) return null
  return (
    <details>
      <summary>Bản chép lời</summary>
      <p className="practice-transcript">{group.transcript}</p>
    </details>
  )
}
