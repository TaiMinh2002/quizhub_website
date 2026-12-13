import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { useAuth } from '../auth/authContext'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { ErrorState, Skeleton } from '../../components/feedback/States'
const blank = {
  name: '',
  slug: '',
  description: '',
  icon_key: 'book',
  sort_order: 0,
  category_id: '',
  subject_id: '',
  parent_id: '',
  is_active: true,
}
export default function AdminTaxonomyPage() {
  const { profile } = useAuth()
  const client = useQueryClient()
  const [kind, setKind] = useState('category')
  const [id, setId] = useState(null)
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState('')
  const query = useQuery({
    queryKey: ['admin-taxonomy', profile.id],
    queryFn: () => rpc('admin_get_taxonomy'),
  })
  function field(name, value) {
    setForm((previous) => ({ ...previous, [name]: value }))
  }
  async function save() {
    if (busy) return
    setBusy(true)
    setMessage('')
    const data = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      is_active: form.is_active,
    }
    if (kind !== 'topic')
      Object.assign(data, {
        description: form.description,
        sort_order: Number(form.sort_order),
      })
    if (kind === 'category') data.icon_key = form.icon_key
    if (kind === 'subject') data.category_id = form.category_id
    if (kind === 'topic')
      Object.assign(data, {
        subject_id: form.subject_id,
        parent_id: form.parent_id || null,
      })
    try {
      await rpc(`admin_save_${kind}`, { p_id: id, p_data: data })
      await client.invalidateQueries({ queryKey: ['admin-taxonomy'] })
      await client.invalidateQueries({ queryKey: ['taxonomy'] })
      setId(null)
      setForm(blank)
      setMessage('Đã lưu danh mục.')
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }
  if (query.isPending) return <Skeleton />
  if (query.isError)
    return (
      <ErrorState
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    )
  const rows =
    query.data[
      { category: 'categories', subject: 'subjects', topic: 'topics' }[kind]
    ]
  return (
    <section>
      <h1>Danh mục học tập</h1>
      <label>
        Loại danh mục
        <select
          value={kind}
          onChange={(event) => {
            setKind(event.target.value)
            setId(null)
            setForm(blank)
          }}
        >
          <option value="category">Lĩnh vực</option>
          <option value="subject">Môn học</option>
          <option value="topic">Chủ đề</option>
        </select>
      </label>
      <div className="taxonomy-grid">
        <form
          className="form-panel"
          onSubmit={(event) => {
            event.preventDefault()
            if (!form.is_active && id) setConfirming(true)
            else void save()
          }}
        >
          <h2>{id ? 'Sửa danh mục' : 'Thêm danh mục'}</h2>
          <label>
            Tên
            <input
              required
              minLength={2}
              maxLength={100}
              value={form.name}
              onChange={(event) => field('name', event.target.value)}
            />
          </label>
          <label>
            Slug
            <input
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              maxLength={100}
              value={form.slug}
              onChange={(event) => field('slug', event.target.value)}
            />
          </label>
          {kind !== 'topic' && (
            <>
              <label>
                Mô tả
                <textarea
                  maxLength={1000}
                  value={form.description}
                  onChange={(event) => field('description', event.target.value)}
                />
              </label>
              <label>
                Thứ tự
                <input
                  type="number"
                  required
                  value={form.sort_order}
                  onChange={(event) => field('sort_order', event.target.value)}
                />
              </label>
            </>
          )}
          {kind === 'category' && (
            <label>
              Biểu tượng
              <select
                value={form.icon_key}
                onChange={(event) => field('icon_key', event.target.value)}
              >
                {[
                  'book',
                  'languages',
                  'code',
                  'flask',
                  'globe',
                  'calculator',
                ].map((icon) => (
                  <option key={icon}>{icon}</option>
                ))}
              </select>
            </label>
          )}
          {kind === 'subject' && (
            <label>
              Lĩnh vực
              <select
                required
                value={form.category_id}
                onChange={(event) => field('category_id', event.target.value)}
              >
                <option value="">Chọn lĩnh vực</option>
                {query.data.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                    {!category.is_active && ' (ẩn)'}
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === 'topic' && (
            <>
              <label>
                Môn học
                <select
                  required
                  value={form.subject_id}
                  onChange={(event) => {
                    field('subject_id', event.target.value)
                    field('parent_id', '')
                  }}
                >
                  <option value="">Chọn môn học</option>
                  {query.data.subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Chủ đề cha
                <select
                  value={form.parent_id}
                  onChange={(event) => field('parent_id', event.target.value)}
                >
                  <option value="">Không có</option>
                  {query.data.topics
                    .filter(
                      (topic) =>
                        topic.subject_id === form.subject_id && topic.id !== id,
                    )
                    .map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.name}
                      </option>
                    ))}
                </select>
              </label>
            </>
          )}
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(event) => field('is_active', event.target.checked)}
            />
            Đang hoạt động
          </label>
          <Button disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu danh mục'}</Button>
          {id && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setId(null)
                setForm(blank)
              }}
            >
              Hủy sửa
            </Button>
          )}
          <p role="status">{message}</p>
        </form>
        <div className="taxonomy-list">
          {rows.length ? (
            rows.map((row) => (
              <article key={row.id}>
                <div>
                  <strong>{row.name}</strong>
                  <p>
                    {row.slug} · {row.is_active ? 'Hoạt động' : 'Đã ẩn'}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setId(row.id)
                    setForm({
                      ...blank,
                      ...row,
                      parent_id: row.parent_id || '',
                    })
                    setMessage('')
                  }}
                >
                  Sửa
                </Button>
              </article>
            ))
          ) : (
            <p>Chưa có danh mục thuộc loại này.</p>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={confirming}
        title="Ẩn danh mục này?"
        onCancel={() => {
          if (!busy) setConfirming(false)
        }}
        onConfirm={save}
      >
        <p>
          Danh mục và nội dung bên dưới sẽ không xuất hiện trong danh mục công
          khai.
        </p>
      </ConfirmDialog>
    </section>
  )
}
