import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getTaxonomy } from '../catalog/api'
import { rpc } from '../../lib/rpc'
import { Button } from '../../components/ui/Button'
import {
  ErrorState,
  Skeleton,
  EmptyState,
} from '../../components/feedback/States'
import { errorMessage } from '../../lib/errors'
import { useCreatorQuery, useCreatorAction } from './useCreator'
export default function BanksPage() {
  const [page, setPage] = useState(0),
    [archived, setArchived] = useState(false)
  const [title, setTitle] = useState(''),
    [description, setDescription] = useState(''),
    [subject, setSubject] = useState('')
  const query = useCreatorQuery(
    ['banks', page, archived],
    'list_my_question_banks',
    { p_offset: page * 24, p_limit: 24, p_archived: archived },
  )
  const taxonomy = useQuery({ queryKey: ['taxonomy'], queryFn: getTaxonomy })
  const action = useCreatorAction()
  async function create(event) {
    event.preventDefault()
    const result = await action.run(() =>
      rpc('create_question_bank', {
        p_title: title,
        p_description: description,
        p_subject_id: subject,
      }),
    )
    if (result.ok) {
      setTitle('')
      setDescription('')
      setPage(0)
      setArchived(false)
      action.setMessage('Đã tạo ngân hàng.')
    }
  }
  return (
    <section>
      <p className="eyebrow">KHÔNG GIAN TÁC GIẢ</p>
      <h1>Ngân hàng câu hỏi</h1>
      <div className="taxonomy-grid">
        <form className="form-panel" onSubmit={create}>
          <h2>Tạo ngân hàng</h2>
          {taxonomy.isError && (
            <ErrorState
              message={errorMessage(taxonomy.error)}
              onRetry={() => taxonomy.refetch()}
            />
          )}
          <label>
            Tên ngân hàng
            <input
              required
              minLength={2}
              maxLength={150}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label>
            Môn học
            <select
              required
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            >
              <option value="">Chọn môn học</option>
              {taxonomy.data?.subjects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Mô tả
            <textarea
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <Button disabled={action.busy || !taxonomy.data}>
            Tạo ngân hàng
          </Button>
        </form>
        <div>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={archived}
              onChange={(event) => {
                setArchived(event.target.checked)
                setPage(0)
              }}
            />
            Xem ngân hàng đã lưu trữ
          </label>
          {query.isPending ? (
            <Skeleton />
          ) : query.isError ? (
            <ErrorState
              message={errorMessage(query.error)}
              onRetry={() => query.refetch()}
            />
          ) : !query.data.length ? (
            <EmptyState title="Chưa có ngân hàng">
              Tạo ngân hàng đầu tiên để bắt đầu soạn câu hỏi.
            </EmptyState>
          ) : (
            query.data.map((bank) => (
              <article className="list-card" key={bank.id}>
                <h2>
                  <Link to={`/creator/banks/${bank.id}`}>{bank.title}</Link>
                </h2>
                <p>{bank.description}</p>
                <span>
                  {
                    taxonomy.data?.subjects.find(
                      (subject) => subject.id === bank.subject_id,
                    )?.name
                  }
                </span>
              </article>
            ))
          )}
          <div className="hero-actions">
            <Button
              variant="secondary"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Trang trước
            </Button>
            <Button
              variant="secondary"
              disabled={!query.data || query.data.length < 24}
              onClick={() => setPage(page + 1)}
            >
              Trang sau
            </Button>
          </div>
        </div>
      </div>
      <p role="status">{action.message}</p>
    </section>
  )
}
