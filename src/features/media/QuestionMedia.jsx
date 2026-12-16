import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../auth/authContext'
import { supabase } from '../../lib/supabase'

function PrivateMedia({ block }) {
  const [request, setRequest] = useState(0)
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!request) return
    let active = true
    let objectUrl
    const controller = new AbortController()
    async function download() {
      try {
        const { data, error } = await supabase.storage
          .from('quiz-author-media')
          .download(block.asset_id, undefined, { signal: controller.signal })
        if (error) throw error
        if (!active) return
        objectUrl = URL.createObjectURL(data)
        setUrl(objectUrl)
      } catch {
        if (active) setError(true)
      }
    }
    void download()
    return () => {
      active = false
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [block.asset_id, request])

  if (url)
    return block.kind === 'image' ? (
      <img src={url} alt={block.text} />
    ) : (
      <audio src={url} controls aria-label={block.text} />
    )
  return (
    <div>
      <p>{block.text}</p>
      {error && (
        <p role="alert">Không tải được tệp hoặc quyền truy cập đã hết hạn.</p>
      )}
      <Button
        type="button"
        variant="secondary"
        disabled={request > 0 && !error}
        onClick={() => {
          setError(false)
          setRequest(request + 1)
        }}
      >
        {error
          ? 'Thử tải lại'
          : request
            ? 'Đang tải…'
            : block.kind === 'image'
              ? 'Mở ảnh'
              : 'Tải audio'}
      </Button>
    </div>
  )
}

export default function QuestionMedia({ block }) {
  const { profile } = useAuth()
  return profile?.status === 'active' ? (
    <PrivateMedia key={profile.id + ':' + block.asset_id} block={block} />
  ) : (
    <p>{block.text}</p>
  )
}
