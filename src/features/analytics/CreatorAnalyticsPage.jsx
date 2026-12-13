import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCreatorQuery } from '../creator/useCreator'
import { QueryState } from '../community/QueryState'
export default function CreatorAnalyticsPage() {
  const { id } = useParams(),
    [days, setDays] = useState(30),
    [version, setVersion] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false)
  const versions = useCreatorQuery(
    ['analytics-versions', id, days],
    'get_creator_analytics',
    { p_quiz_id: id, p_days: days },
  )
  const query = useCreatorQuery(
    ['analytics', id, days, version],
    'get_creator_analytics',
    { p_quiz_id: id, p_days: days, p_version_id: version || null },
  )
  async function download() {
    setBusy(true)
    setMessage('')
    try {
      const refreshed = await query.refetch()
      if (refreshed.error) throw refreshed.error
      const data = refreshed.data
      if (!data) throw new Error('Không tải được thống kê mới nhất.')
      const x = await import('../tools/workbook')
      const rows = data.versions.map((v) => [
        v.version_no,
        v.title,
        v.attempt_count,
        v.completed_count,
        v.average_score == null ? '' : Number(v.average_score),
      ])
      x.downloadWorkbook(
        await x.exportWorkbook(
          ['Version', 'Tên đề', 'Tổng lượt', 'Hoàn thành', 'Điểm trung bình'],
          rows,
          'Summary',
        ),
        'quizhub-creator-summary.xlsx',
      )
    } catch (e) {
      setMessage(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section>
      <Link to="/creator/quizzes">← Đề của tôi</Link>
      <h1>Thống kê tác giả</h1>
      <p>
        Tổng hợp lượt tự luyện của đề bạn sở hữu. Không cung cấp danh tính, bài
        làm hay điểm từng người; bảng điểm lớp triển khai ở Phase 5.
      </p>
      <div className="field-grid">
        <label>
          Khoảng thống kê
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            {[7, 30, 90, 365].map((n) => (
              <option key={n} value={n}>
                {n} ngày
              </option>
            ))}
          </select>
        </label>
        <label>
          Version
          <select value={version} onChange={(e) => setVersion(e.target.value)}>
            <option value="">Tất cả version</option>
            {versions.data?.versions.map((v) => (
              <option key={v.version_id} value={v.version_id}>
                Version {v.version_no}
              </option>
            ))}
          </select>
        </label>
      </div>
      <QueryState query={query}>
        {(data) => (
          <>
            <dl className="quiz-facts">
              {[
                ['Tổng lượt', data.attempt_count],
                ['Hoàn thành', data.completed_count],
                ['Đang làm', data.in_progress_count],
                ['Điểm trung bình', data.average_score ?? '—'],
                ['Điểm cao nhất', data.best_score ?? '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {data.pending_finalization > 0 && (
              <p>
                Có {data.pending_finalization} lượt hết hạn đang chờ chủ lượt
                hoặc job chốt; chưa tính vào điểm.
              </p>
            )}
            <h2>Phân bố điểm</h2>
            <ul>
              {[0, 1, 2, 3, 4].map((b) => (
                <li key={b}>
                  {b * 2}–{b === 4 ? '10' : `${b * 2 + 2} (không gồm mốc trên)`}
                  : {data.distribution.find((d) => d.band === b)?.count || 0}{' '}
                  lượt
                </li>
              ))}
            </ul>
            <h2>Theo version</h2>
            <ul>
              {data.versions.map((v) => (
                <li key={v.version_id}>
                  Version {v.version_no}: {v.completed_count}/{v.attempt_count}{' '}
                  lượt hoàn thành · {v.average_score ?? '—'}/10
                </li>
              ))}
            </ul>
            <button className="button" disabled={busy} onClick={download}>
              Xuất thống kê .xlsx
            </button>
            <p role="status">{message}</p>
          </>
        )}
      </QueryState>
    </section>
  )
}
