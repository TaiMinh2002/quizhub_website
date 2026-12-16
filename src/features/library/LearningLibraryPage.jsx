import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../components/ui/Button'
import { QuizCard } from '../../components/quiz/QuizCard'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { useAuth } from '../auth/authContext'
import { QueryState, Pager } from '../community/QueryState'
import { errorMessage } from '../../lib/errors'
import { rpc } from '../../lib/rpc'

const badges = [
  ['first_attempt', 'Bài thi đầu tiên', 'Nộp bài thi đầu tiên.'],
  ['five_attempts', 'Kiên trì', 'Nộp đủ 5 lượt thi.'],
  ['perfect_score', 'Điểm tuyệt đối', 'Đạt 10/10 trong một lượt thi.'],
]

export default function LearningLibraryPage() {
  const { profile } = useAuth()
  const client = useQueryClient()
  const key = ['learning-library', profile.id]
  const [collection, setCollection] = useState('')
  const [editing, setEditing] = useState(null)
  const [remove, setRemove] = useState(null)
  const [showFeed, setShowFeed] = useState(false)
  const [feedPage, setFeedPage] = useState(0)
  const collections = useQuery({
    queryKey: [...key, 'collections'],
    queryFn: () => rpc('list_quiz_collections'),
  })
  const items = useQuery({
    queryKey: [...key, 'collection', collection],
    queryFn: () => rpc('list_collection_quizzes', { p_id: collection }),
    enabled: Boolean(collection),
  })
  const awards = useQuery({
    queryKey: [...key, 'badges'],
    queryFn: () => rpc('get_my_learning_badges'),
  })
  const feed = useQuery({
    queryKey: [...key, 'feed', feedPage],
    queryFn: () =>
      rpc('list_followed_quizzes', { p_offset: feedPage * 24, p_limit: 24 }),
    enabled: showFeed,
  })
  const authors = useQuery({
    queryKey: [...key, 'authors'],
    queryFn: () => rpc('list_followed_creators'),
    enabled: showFeed,
  })
  const mutation = useMutation({
    mutationFn: ({ name, params }) => rpc(name, params),
    onSuccess: (id, { name }) => {
      if (name === 'save_quiz_collection') {
        setEditing(null)
        setCollection(id)
      }
      if (name === 'delete_quiz_collection') {
        setCollection('')
        setRemove(null)
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  })
  const selected = collections.data?.find((c) => c.id === collection)
  return (
    <section className="page-section">
      <h1>Thư viện học tập</h1>
      <section className="study-panel">
        <h2>Bộ sưu tập</h2>
        <QueryState query={collections}>
          {(groups) => (
            <label>
              Chọn bộ sưu tập
              <select
                value={collection}
                onChange={(event) => setCollection(event.target.value)}
              >
                <option value="">Chọn bộ</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </QueryState>
        <div className="hero-actions">
          <Button variant="secondary" onClick={() => setEditing({})}>
            Tạo bộ sưu tập
          </Button>
          {selected && (
            <>
              <Button variant="secondary" onClick={() => setEditing(selected)}>
                Đổi tên
              </Button>
              <Button variant="secondary" onClick={() => setRemove(selected)}>
                Xóa bộ sưu tập
              </Button>
            </>
          )}
        </div>
        {editing && (
          <form
            className="form-panel"
            key={editing.id ?? 'new'}
            onSubmit={(event) => {
              event.preventDefault()
              mutation.mutate({
                name: 'save_quiz_collection',
                params: {
                  p_id: editing.id ?? null,
                  p_name: new FormData(event.currentTarget).get('name'),
                },
              })
            }}
          >
            <label>
              Tên bộ sưu tập
              <input
                name="name"
                required
                maxLength={80}
                defaultValue={editing.name}
              />
            </label>
            <Button disabled={mutation.isPending}>Lưu bộ sưu tập</Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditing(null)}
            >
              Hủy
            </Button>
          </form>
        )}
        {collection && (
          <QueryState query={items}>
            {(quizzes) =>
              quizzes.length ? (
                <div className="feature-grid">
                  {quizzes.map((quiz) => (
                    <div key={quiz.id}>
                      <QuizCard quiz={quiz} />
                      <Button
                        variant="secondary"
                        disabled={mutation.isPending}
                        onClick={() =>
                          mutation.mutate({
                            name: 'set_collection_quiz',
                            params: {
                              p_id: collection,
                              p_quiz_id: quiz.id,
                              p_saved: false,
                            },
                          })
                        }
                      >
                        Bỏ khỏi bộ
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p>
                  Chưa có đề công khai trong bộ này. Bạn có thể lưu đề từ trang
                  chi tiết.
                </p>
              )
            }
          </QueryState>
        )}
      </section>
      <section className="study-panel">
        <h2>Huy hiệu</h2>
        <QueryState query={awards}>
          {(earned) => (
            <ul>
              {badges.map(([id, name, hint]) => (
                <li key={id}>
                  <strong>{name}</strong> · {earned[id] ? 'Đã đạt' : hint}
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </section>
      <details
        className="study-panel"
        onToggle={(event) => setShowFeed(event.currentTarget.open)}
      >
        <summary>Đề từ tác giả đang theo dõi</summary>
        {showFeed && (
          <QueryState query={authors}>
            {(entries) =>
              entries.length ? (
                <ul>
                  {entries.map((entry) => (
                    <li key={entry.id}>
                      {entry.name}{' '}
                      <Button
                        variant="secondary"
                        disabled={mutation.isPending}
                        onClick={() =>
                          mutation.mutate({
                            name: 'unfollow_creator',
                            params: { p_id: entry.id },
                          })
                        }
                      >
                        Bỏ theo dõi
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Chưa theo dõi tác giả nào.</p>
              )
            }
          </QueryState>
        )}
        {showFeed && (
          <QueryState query={feed}>
            {(quizzes) => (
              <>
                {quizzes.length ? (
                  <div className="feature-grid">
                    {quizzes.map((quiz) => (
                      <QuizCard key={quiz.id} quiz={quiz} />
                    ))}
                  </div>
                ) : (
                  <p>Chưa có đề mới trong danh sách này.</p>
                )}
                <Pager
                  page={feedPage}
                  setPage={setFeedPage}
                  count={quizzes.length}
                />
              </>
            )}
          </QueryState>
        )}
      </details>
      {mutation.isError && <p role="alert">{errorMessage(mutation.error)}</p>}
      <ConfirmDialog
        open={Boolean(remove)}
        title="Xóa bộ sưu tập?"
        busy={mutation.isPending}
        onCancel={() => setRemove(null)}
        onConfirm={() =>
          mutation.mutate({
            name: 'delete_quiz_collection',
            params: { p_id: remove.id },
          })
        }
      >
        Đề gốc vẫn có trong kho đề.
      </ConfirmDialog>
    </section>
  )
}
