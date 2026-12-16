import { useRef, useState } from 'react'
import { rpc } from '../../lib/rpc'
import { supabase } from '../../lib/supabase'
import { errorMessage } from '../../lib/errors'

const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
const audioTypes = ['audio/mpeg', 'audio/mp4', 'audio/ogg']

export function MediaUpload({ kind, ready, onBusy, onUploaded }) {
  const pending = useRef(null)
  const [error, setError] = useState('')
  const allowed = kind === 'image' ? imageTypes : audioTypes
  async function upload(file) {
    if (!file) return
    const max = kind === 'image' ? 500000 : 2000000
    if (!allowed.includes(file.type) || file.size < 1 || file.size > max) {
      setError(
        kind === 'image'
          ? 'Chọn ảnh JPEG, PNG hoặc WebP đến 500 KB.'
          : 'Chọn audio MP3, M4A hoặc OGG đến 2 MB.',
      )
      return
    }
    if (
      pending.current?.file.name !== file.name ||
      pending.current?.file.lastModified !== file.lastModified ||
      pending.current?.file.size !== file.size ||
      pending.current?.file.type !== file.type
    )
      pending.current = { file, request: crypto.randomUUID(), id: null }
    const transfer = pending.current
    setError('')
    onBusy(true)
    try {
      transfer.id ??= await rpc('reserve_question_media', {
        p_kind: kind,
        p_mime: file.type,
        p_bytes: file.size,
        p_request_id: transfer.request,
      })
      try {
        await rpc('complete_question_media', { p_id: transfer.id })
      } catch (previous) {
        if (previous.message !== 'MEDIA_UPLOAD_REQUIRED') throw previous
        const { error } = await supabase.storage
          .from('quiz-author-media')
          .upload(transfer.id, file, {
            contentType: file.type,
            upsert: false,
          })
        if (error) throw error
        await rpc('complete_question_media', { p_id: transfer.id })
      }
      onUploaded(transfer.id)
      pending.current = null
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      onBusy(false)
    }
  }
  return (
    <>
      <label>
        {kind === 'image' ? 'Tệp ảnh' : 'Tệp audio'}
        <input
          type="file"
          accept={allowed.join(',')}
          onChange={(event) => {
            const [file] = event.target.files
            event.target.value = ''
            void upload(file)
          }}
        />
      </label>
      {ready && <small>Đã đính kèm tệp.</small>}
      {error && <p role="alert">{error}</p>}
    </>
  )
}
