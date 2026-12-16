import { SubjectOptions } from '../catalog/SubjectOptions'
import { StudyHeader, StudyEmpty } from '../../components/layout/StudyUI'
import {
  CalendarDays,
  Download,
  FileCheck2,
  History,
  RotateCcw,
} from 'lucide-react'
import { Pager } from '../community/QueryState'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { getTaxonomy } from '../catalog/api'
import { Button } from '../../components/ui/Button'
import { ErrorState, Skeleton } from '../../components/feedback/States'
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
      <StudyHeader
        art="history"
        title="Lịch sử làm bài"
        description="Tiếp tục bài đang làm hoặc xem kết quả của những lần thi trước."
      >
        <Button
          variant="secondary"
          disabled={exporting || query.isError}
          onClick={download}
        >
          <Download size={17} />
          {exporting ? 'Đang xuất…' : 'Xuất lịch sử .xlsx'}
        </Button>
      </StudyHeader>
      <div className="study-panel filter-panel">
        <div className="panel-head">
          <h2>
            <CalendarDays />
            Lọc lịch sử
          </h2>
          {filtered && (
            <button
              type="button"
              className="reset-link"
              onClick={() => {
                setPage(0)
                setStatus('')
                setSubject('')
                setFrom('')
                setTo('')
              }}
            >
              <RotateCcw size={15} />
              Xóa bộ lọc
            </button>
          )}
        </div>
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
              <SubjectOptions taxonomy={taxonomy.data} />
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
            Đến ngày (GMT+7)
            <input
              aria-label="Đến ngày (GMT+7, gồm cả ngày)"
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
      </div>
      {taxonomy.isError && (
        <p role="alert">
          Không tải được bộ lọc môn.{' '}
          <button onClick={() => taxonomy.refetch()}>Thử lại</button>
        </p>
      )}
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
            <StudyEmpty
              icon={History}
              title={
                filtered ? 'Không có lượt thi phù hợp' : 'Chưa có lượt thi'
              }
            >
              {filtered ? (
                <p>Thử đổi môn học, trạng thái hoặc khoảng ngày.</p>
              ) : (
                <Link className="button" to="/explore">
                  Khám phá đề thi
                </Link>
              )}
            </StudyEmpty>
          ) : (
            query.data.items.map((item) => (
              <article
                className="study-panel history-row"
                key={item.attempt_id}
              >
                <span className="study-icon">
                  <FileCheck2 size={21} />
                </span>
                <div>
                  <h2>{item.title}</h2>
                  {item.assignment_id && <p>Bài được giao trong lớp</p>}
                  <p>{new Date(item.started_at).toLocaleString('vi-VN')}</p>
                </div>
                <span
                  className="study-tag"
                  data-tone={
                    item.status === 'submitted'
                      ? 'green'
                      : item.status === 'expired'
                        ? 'orange'
                        : 'blue'
                  }
                >
                  {item.status === 'in_progress'
                    ? 'Đang làm'
                    : item.status === 'submitted'
                      ? 'Đã nộp'
                      : 'Đã hết hạn'}
                </span>
                {item.score_10 !== null && (
                  <strong>Điểm: {Number(item.score_10).toFixed(2)}/10</strong>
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
      <Pager
        page={page}
        setPage={setPage}
        count={query.data?.items.length ?? 0}
      />
    </section>
  )
}
