import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { errorMessage } from '../../lib/errors'
import { rpc } from '../../lib/rpc'
import { useAuth } from '../auth/authContext'

export function QuizLibraryActions({ quizId }) {
  const { profile } = useAuth()
  const client = useQueryClient()
  const key = ['learning-library', profile.id]
  const [open, setOpen] = useState(false)
  const collections = useQuery({
    queryKey: [...key, 'collections', quizId],
    queryFn: () => rpc('list_quiz_collections', { p_quiz_id: quizId }),
    enabled: open,
  })
  const follows = useQuery({
    queryKey: [...key, 'follows', quizId],
    queryFn: () => rpc('get_quiz_creator_follow', { p_quiz_id: quizId }),
    enabled: open,
  })
  const mutation = useMutation({
    mutationFn: ({ name, params }) => rpc(name, params),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  })
  return (
    <details
      className="study-panel"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Bộ sưu tập và theo dõi tác giả</summary>
      {open && (
        <>
          {(collections.isPending || follows.isPending) && (
            <p role="status">Đang tải…</p>
          )}
          {(collections.isError || follows.isError) && (
            <Button
              variant="secondary"
              onClick={() =>
                void Promise.all([collections.refetch(), follows.refetch()])
              }
            >
              Thử tải lại
            </Button>
          )}
          {!!collections.data?.length && (
            <fieldset>
              <legend>Lưu đề vào bộ sưu tập</legend>
              {collections.data.map((group) => (
                <label key={group.id}>
                  <input
                    type="checkbox"
                    checked={group.contains}
                    disabled={mutation.isPending}
                    onChange={(event) =>
                      mutation.mutate({
                        name: 'set_collection_quiz',
                        params: {
                          p_id: group.id,
                          p_quiz_id: quizId,
                          p_saved: event.target.checked,
                        },
                      })
                    }
                  />{' '}
                  {group.name}
                </label>
              ))}
            </fieldset>
          )}
          {collections.data?.length === 0 && (
            <Link to="/library">Tạo bộ sưu tập</Link>
          )}
          {follows.data?.available && (
            <Button
              variant="secondary"
              disabled={mutation.isPending}
              onClick={() =>
                mutation.mutate({
                  name: 'set_quiz_creator_follow',
                  params: {
                    p_quiz_id: quizId,
                    p_following: !follows.data.following,
                  },
                })
              }
            >
              {follows.data.following
                ? 'Bỏ theo dõi tác giả'
                : 'Theo dõi tác giả'}
            </Button>
          )}
          {mutation.isError && (
            <p role="alert">{errorMessage(mutation.error)}</p>
          )}
        </>
      )}
    </details>
  )
}
