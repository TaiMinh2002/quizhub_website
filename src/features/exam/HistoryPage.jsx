import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { getTaxonomy } from '../catalog/api'
import { Button } from '../../components/ui/Button'
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/feedback/States'
export default function HistoryPage() {
  const { profile } = useAuth(),
    [page, setPage] = useState(0)
  const [status, setStatus] = useState(''),
    [subject, setSubject] = useState(''),
    [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [exporting, setExporting] = useState(false),
    [message, setMessage] = useState('')
  const taxonomy = useQuery({ queryKey: ['taxonomy'], queryFn: getTaxonomy })
  const filters = {
    p_status: status || null,
    p_subject_id: subject || null,
    p_from: from ? new Date(`${from}T00:00:00+07:00`).toISOString() : null,
    p_to: to
      ? new Date(
          new Date(`${to}T00:00:00+07:00`).getTime() + 86400000,
        ).toISOString()
      : null,
  }
  const filtered = Boolean(status || subject || from || to)
  async function download() {
    setExporting(true)
    setMessage('')
    try {
      const rows = []
      for (let offset = 0; offset < 5000; offset += 50) {
        const page = await rpc('list_my_attempt_history', {
          ...filters,
          p_offset: offset,
          p_limit: 50,
        })
        rows.push(...page.items)
        if (page.items.length < 50) break
      }
      const x = await import('../tools/workbook')
      x.downloadWorkbook(
        await x.exportWorkbook(
          ['Đề', 'Trạng thái', 'Điểm /10', 'Bắt đầu'],
          rows.map((r) => [
            r.title,
            r.status,
            r.score_10 == null ? '' : Number(r.score_10),
            r.started_at,
          ]),
          'History',
        ),
        'quizhub-my-history.xlsx',
      )
      setMessage(
        `Đã xuất ${rows.length} lượt theo bộ lọc.${rows.length === 5000 ? ' Đã đạt giới hạn 5.000; hãy thu hẹp khoảng ngày để xuất phần còn lại.' : ''}`,
      )
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setExporting(false)
    }
  }
  const query = useQuery({
    queryKey: ['attempt-history', profile.id, page, filters],
    queryFn: () =>
      rpc(filtered ? 'list_my_attempt_history' : 'list_my_attempts', {
        ...(filtered ? filters : {}),
        p_offset: page * 24,
        p_limit: 24,
      }),
    staleTime: 0,
  })
  return (
    <section>
      <h1>Lịch sử làm bài</h1>
      <div className="field-grid">
        <label>
          Trạng thái
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(0)
            }}
          >
            <option value="">Tất cả</option>
            <option value="in_progress">Đang làm</option>
            <option value="submitted">Đã nộp</option>
            <option value="expired">Hết hạn</option>
          </select>
        </label>
        <label>
          Môn học
          <select
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value)
              setPage(0)
            }}
          >
            <option value="">Tất cả môn</option>
            {taxonomy.data?.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Từ ngày (GMT+7)
          <input
            type="date"
            max={to || undefined}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value)
              setPage(0)
            }}
          />
        </label>
        <label>
          Đến ngày (GMT+7, gồm cả ngày)
          <input
            type="date"
            min={from || undefined}
            value={to}
            onChange={(e) => {
              setTo(e.target.value)
              setPage(0)
            }}
          />
        </label>
      </div>
      {taxonomy.isError && (
        <p role="alert">
          Không tải được bộ lọc môn.{' '}
          <button onClick={() => taxonomy.refetch()}>Thử lại</button>
        </p>
      )}
      <button
        className="button button-secondary"
        disabled={exporting || query.isError}
        onClick={download}
      >
        Xuất lịch sử .xlsx
      </button>
      <p role="status">{message}</p>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <ErrorState
          message={errorMessage(query.error)}
          onRetry={() => query.refetch()}
        />
      ) : (
        <>
          {query.data.pending_finalization > 0 && (
            <p role="status">
              Còn {query.data.pending_finalization} bài hết hạn đang chờ chốt.{' '}
              <button
                className="button button-secondary"
                onClick={() => query.refetch()}
              >
                Chốt và tải lại
              </button>
            </p>
          )}
          {!query.data.items.length ? (
            <EmptyState title="Chưa có lượt thi">
              Khám phá một đề công khai để bắt đầu.
            </EmptyState>
          ) : (
            query.data.items.map((item) => (
              <article className="list-card" key={item.attempt_id}>
                <h2>{item.title}</h2>
                {item.assignment_id && <p>Bài được giao trong lớp</p>}
                <p>
                  {new Date(item.started_at).toLocaleString('vi-VN')} ·{' '}
                  {item.status === 'in_progress'
                    ? 'Đang làm'
                    : item.status === 'submitted'
                      ? 'Đã nộp'
                      : 'Đã hết hạn'}
                </p>
                {item.score_10 !== null && (
                  <p>Điểm: {Number(item.score_10).toFixed(2)}/10</p>
                )}
                <Link
                  className="button button-secondary"
                  to={`/attempt/${item.attempt_id}${item.status === 'in_progress' ? '' : '/result'}`}
                >
                  {item.status === 'in_progress' ? 'Tiếp tục' : 'Xem kết quả'}
                </Link>
              </article>
            ))
          )}
        </>
      )}
      <div className="hero-actions">
        <Button
          variant="secondary"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          Trang trước
        </Button>
        <Button
          variant="secondary"
          disabled={!query.data || query.data.items.length < 24}
          onClick={() => setPage(page + 1)}
        >
          Trang sau
        </Button>
      </div>
    </section>
  )
}
