import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { Schedule } from '../catalog/QuizMetrics'
import { useAuth } from '../auth/authContext'
import { Pager, QueryState } from '../community/QueryState'
import { errorMessage } from '../../lib/errors'
import { rpc } from '../../lib/rpc'

const ratings = ['Quên', 'Khó', 'Nhớ', 'Dễ']
const pageSize = 20

function StudyCard({ card, busy, rate }) {
  const [shown, setShown] = useState(false)
  return (
    <article className="study-panel">
      <h2>{card.deck}</h2>
      <p className="whitespace-pre-wrap">{card.front}</p>
      {shown ? (
        <>
          <p className="whitespace-pre-wrap">{card.back}</p>
          <div className="hero-actions" aria-label="Mức độ nhớ">
            {ratings.map((label, index) => (
              <Button key={label} disabled={busy} onClick={() => rate(index)}>
                {label}
              </Button>
            ))}
          </div>
        </>
      ) : (
        <Button onClick={() => setShown(true)}>Lật thẻ</Button>
      )}
    </article>
  )
}

function CardEditor({ card, defaultDeck, busy, onCancel, onSave }) {
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  return (
    <form
      className="form-panel"
      onChange={() => setRequestId(crypto.randomUUID())}
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        onSave({
          p_id: card?.id ?? null,
          p_revision: card?.revision ?? null,
          p_deck: data.get('deck'),
          p_front: data.get('front'),
          p_back: data.get('back'),
          p_request_id: requestId,
        })
      }}
    >
      <h2>{card ? 'Sửa thẻ' : 'Tạo thẻ mới'}</h2>
      <label>
        Tên bộ thẻ
        <input
          name="deck"
          required
          maxLength={60}
          defaultValue={card?.deck ?? defaultDeck}
        />
      </label>
      <label>
        Mặt trước
        <textarea
          name="front"
          required
          maxLength={500}
          defaultValue={card?.front}
        />
      </label>
      <label>
        Mặt sau
        <textarea
          name="back"
          required
          maxLength={2000}
          defaultValue={card?.back}
        />
      </label>
      <div className="hero-actions">
        <Button disabled={busy}>Lưu thẻ</Button>
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={busy}
        >
          Hủy
        </Button>
      </div>
    </form>
  )
}

export default function FlashcardsPage() {
  const { profile } = useAuth()
  const client = useQueryClient()
  const [studying, setStudying] = useState(true)
  const [deck, setDeck] = useState('')
  const [page, setPage] = useState(0)
  const [edit, setEdit] = useState(null)
  const [remove, setRemove] = useState(null)
  const key = ['flashcards', profile.id]
  const query = useQuery({
    queryKey: [...key, studying, deck, page],
    queryFn: () =>
      rpc('list_flashcards', {
        p_deck: deck || null,
        p_due_only: studying,
        p_offset: page * pageSize,
        p_limit: pageSize,
      }),
    refetchInterval: studying ? 60000 : false,
  })
  const change = useMutation({
    mutationFn: ({ name, params }) => rpc(name, params),
    onSuccess: (_, { name }) => {
      if (name === 'save_flashcard') setEdit(null)
      if (name === 'delete_flashcard') {
        setRemove(null)
        if (query.data.items.length === 1 && page) setPage(page - 1)
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  })
  return (
    <section className="page-section">
      <h1>Flashcard</h1>
      <div className="hero-actions">
        <Button
          variant={studying ? 'primary' : 'secondary'}
          aria-pressed={studying}
          onClick={() => {
            setStudying(true)
            setPage(0)
          }}
        >
          Ôn đến hạn
        </Button>
        <Button
          variant={studying ? 'secondary' : 'primary'}
          aria-pressed={!studying}
          onClick={() => {
            setStudying(false)
            setPage(0)
          }}
        >
          Tất cả thẻ
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            change.reset()
            setEdit({})
          }}
        >
          Tạo thẻ
        </Button>
      </div>
      {change.isError && <p role="alert">{errorMessage(change.error)}</p>}
      {edit && (
        <CardEditor
          key={edit.id ?? 'new'}
          card={edit.id ? edit : null}
          defaultDeck={deck}
          busy={change.isPending}
          onCancel={() => setEdit(null)}
          onSave={(params) => change.mutate({ name: 'save_flashcard', params })}
        />
      )}
      <QueryState query={query}>
        {(data) => {
          const first = data.items[0]
          return (
            <>
              <label>
                Bộ thẻ
                <select
                  value={deck}
                  onChange={(event) => {
                    setDeck(event.target.value)
                    setPage(0)
                  }}
                >
                  <option value="">Tất cả bộ thẻ</option>
                  {[...new Set([...(deck ? [deck] : []), ...data.decks])].map(
                    (name) => (
                      <option key={name}>{name}</option>
                    ),
                  )}
                </select>
              </label>
              <p role="status">{data.due_count} thẻ đến hạn</p>
              {studying ? (
                first ? (
                  <StudyCard
                    key={first.id + ':' + first.revision}
                    card={first}
                    busy={change.isPending}
                    rate={(rating) =>
                      change.mutate({
                        name: 'review_flashcard',
                        params: {
                          p_id: first.id,
                          p_revision: first.revision,
                          p_rating: rating,
                        },
                      })
                    }
                  />
                ) : (
                  <p>
                    Không có thẻ cần ôn lúc này.
                    {data.next_due_at && (
                      <>
                        {' '}
                        Lịch tiếp theo <Schedule value={data.next_due_at} />.
                      </>
                    )}
                  </p>
                )
              ) : (
                <>
                  {!data.items.length && <p>Chưa có thẻ trong bộ này.</p>}
                  {data.items.map((card) => (
                    <article className="study-panel" key={card.id}>
                      <h2>{card.front}</h2>
                      <p>{card.deck}</p>
                      <p>
                        <Schedule value={card.due_at} />
                      </p>
                      <div className="hero-actions">
                        <Button
                          variant="secondary"
                          onClick={() => {
                            change.reset()
                            setEdit(card)
                          }}
                        >
                          Sửa thẻ
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => {
                            change.reset()
                            setRemove(card)
                          }}
                        >
                          Xóa thẻ
                        </Button>
                      </div>
                    </article>
                  ))}
                  <Pager
                    page={page}
                    setPage={setPage}
                    count={data.total - page * pageSize}
                    limit={pageSize + 1}
                  />
                </>
              )}
            </>
          )
        }}
      </QueryState>
      <ConfirmDialog
        open={Boolean(remove)}
        title="Xóa thẻ này?"
        busy={change.isPending}
        onCancel={() => setRemove(null)}
        onConfirm={() => {
          change.mutate({
            name: 'delete_flashcard',
            params: { p_id: remove.id, p_revision: remove.revision },
          })
          setRemove(null)
        }}
      >
        Thẻ và lịch ôn của thẻ sẽ bị xóa.
      </ConfirmDialog>
    </section>
  )
}
