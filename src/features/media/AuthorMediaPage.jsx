import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/authContext'
import { QueryState } from '../community/QueryState'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { Schedule } from '../catalog/QuizMetrics'
import { errorMessage } from '../../lib/errors'
import { rpc } from '../../lib/rpc'
import { supabase } from '../../lib/supabase'

export default function AuthorMediaPage() {
  const { profile } = useAuth()
  const key = ['author-media', profile.id]
  const client = useQueryClient()
  const [selected, setSelected] = useState(null)
  const media = useQuery({
    queryKey: key,
    queryFn: () => rpc('list_question_media'),
  })
  const cleanup = useMutation({
    mutationFn: async (id) => {
      await rpc('delete_question_media', { p_id: id, p_finalize: false })
      const { error } = await supabase.storage
        .from('quiz-author-media')
        .remove([id])
      if (error) throw error
      await rpc('delete_question_media', { p_id: id, p_finalize: true })
    },
    onSuccess: () => setSelected(null),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  })
  return (
    <section className="page-section">
      <h1>Ảnh và audio câu hỏi</h1>
      <p>
        Tệp gắn với câu hỏi hoặc phiên bản đã xuất bản được giữ lại. Bạn có thể
        xóa tệp chưa sử dụng.
      </p>
      <QueryState query={media}>
        {(items) =>
          items.length ? (
            <ul>
              {items.map((item) => (
                <li key={item.id} className="study-panel">
                  {item.kind === 'image' ? 'Ảnh' : 'Audio'} ·{' '}
                  {Math.ceil(item.bytes / 1000)} KB ·{' '}
                  <Schedule value={item.created_at} />
                  {item.referenced ? (
                    <p>Đang được sử dụng</p>
                  ) : (
                    <Button
                      variant="secondary"
                      disabled={cleanup.isPending}
                      onClick={() => {
                        cleanup.reset()
                        setSelected(item)
                      }}
                    >
                      {item.state === 'deleting'
                        ? 'Tiếp tục xóa'
                        : 'Xóa tệp chưa dùng'}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>
              Chưa có tệp. Bạn có thể đính kèm ảnh và audio trong trình soạn câu
              hỏi.
            </p>
          )
        }
      </QueryState>
      {cleanup.isError && <p role="alert">{errorMessage(cleanup.error)}</p>}
      <ConfirmDialog
        open={Boolean(selected)}
        title="Xóa tệp?"
        busy={cleanup.isPending}
        onCancel={() => setSelected(null)}
        onConfirm={() => cleanup.mutate(selected.id)}
      >
        Tệp đã xóa sẽ không mở lại được.
      </ConfirmDialog>
    </section>
  )
}
