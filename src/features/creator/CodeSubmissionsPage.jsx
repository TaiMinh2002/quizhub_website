import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState } from '../../components/feedback/States'
import { SubmissionFeedbackEditor } from '../../components/quiz/SubmissionFeedbackEditor'
import { Schedule } from '../catalog/QuizMetrics'
import { Pager, QueryState } from '../community/QueryState'
import { useCreatorQuery } from './useCreator'
import { CodeSubmissionStats } from './CodeSubmissionStats'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'

const pageSize = 24
const emptyFilters = { name: '', from: '', to: '', minScore: '', maxScore: '' }
const exportColumns = ['Tên học sinh', 'Nộp lúc (GMT+7)', 'Điểm tổng /10']
const submissionTime = new Intl.DateTimeFormat('sv-SE', {
  dateStyle: 'short',
  timeStyle: 'medium',
  timeZone: 'Asia/Ho_Chi_Minh',
})

function buildStatsSheet(versions, overviewRows) {
  let totalCents = 0
  let highest = 0
  let lowest = 10
  for (const [, , score] of overviewRows) {
    totalCents += Math.round(score * 100)
    highest = Math.max(highest, score)
    lowest = Math.min(lowest, score)
  }
  const rows = [
    ['Số lượt nộp', overviewRows.length],
    ['Điểm trung bình /10', Math.round(totalCents / overviewRows.length) / 100],
    ['Điểm cao nhất /10', highest],
    ['Điểm thấp nhất /10', lowest],
    [],
    ['Phiên bản', 'Câu hỏi', 'Số lượt đúng', 'Số lượt nộp', 'Tỷ lệ đúng'],
  ]
  for (const [version, detail] of [...versions].sort(([a], [b]) => b - a)) {
    const questionColumns = detail.columns.slice(exportColumns.length)
    const correctCounts = questionColumns.map(() => 0)
    const shownCounts = questionColumns.map(() => 0)
    for (const row of detail.rows) {
      // Objective grading only awards positive points to correct answers.
      row.slice(exportColumns.length).forEach((points, index) => {
        if (typeof points === 'number') shownCounts[index] += 1
        if (points > 0) correctCounts[index] += 1
      })
    }
    questionColumns.forEach((question, index) => {
      const correct = correctCounts[index]
      const total = shownCounts[index]
      rows.push([
        version,
        question,
        correct,
        total,
        total ? Math.round((10_000 * correct) / total) / 10_000 : '',
      ])
    })
  }
  return {
    title: 'Thống kê',
    columns: ['Chỉ số', 'Giá trị'],
    rows,
    headerRows: [1, 7],
    columnFormats: { 5: '0.00%' },
  }
}

function CodeSubmissionList({ quizId, path }) {
  const [page, setPage] = useState(0)
  const [draft, setDraft] = useState(emptyFilters)
  const [applied, setApplied] = useState(emptyFilters)
  const [sort, setSort] = useState('submitted_desc')
  const [exporting, setExporting] = useState(false)
  const [message, setMessage] = useState('')
  const filters = {
    p_student_name: applied.name || null,
    p_from: applied.from || null,
    p_to: applied.to || null,
    p_min_score: applied.minScore === '' ? null : Number(applied.minScore),
    p_max_score: applied.maxScore === '' ? null : Number(applied.maxScore),
  }
  const dirty =
    draft.name.trim() !== applied.name ||
    draft.from !== applied.from ||
    draft.to !== applied.to ||
    draft.minScore !== applied.minScore ||
    draft.maxScore !== applied.maxScore
  const filtered = Object.values(applied).some(Boolean)
  const query = useCreatorQuery(
    ['code-submissions', quizId, page, filters, sort],
    'list_code_submissions',
    {
      p_quiz_id: quizId,
      p_offset: page * pageSize,
      p_limit: pageSize,
      ...filters,
      p_sort: sort,
    },
  )
  function apply(next) {
    setApplied(next)
    setPage(0)
    setMessage('')
  }
  function change(event) {
    const { name, value } = event.target
    setDraft({ ...draft, [name]: value })
    setMessage('')
  }
  async function download() {
    setExporting(true)
    setMessage('')
    try {
      const versions = new Map()
      const overviewRows = []
      let cursor
      while (true) {
        const batch = await rpc('export_code_submissions', {
          p_quiz_id: quizId,
          ...filters,
          p_sort: sort,
          p_before_submitted_at: cursor?.submitted_at ?? null,
          p_before_attempt_id: cursor?.attempt_id ?? null,
          p_before_score_10: cursor?.score_10 ?? null,
        })
        if (!batch.length) break
        for (const entry of batch) {
          const { version_no: version, question_scores: scores } = entry
          if (!versions.has(version)) {
            versions.set(version, {
              title: `Phiên bản ${version}`,
              columns: [
                ...exportColumns,
                ...scores.map((_, index) => `Câu ${index + 1}`),
              ],
              rows: [],
            })
          }
          const row = [
            entry.student_name,
            submissionTime.format(new Date(entry.submitted_at)),
            entry.score_10,
          ]
          overviewRows.push([...row, version])
          versions
            .get(version)
            .rows.push([...row, ...scores.map((score) => score ?? '')])
        }
        cursor = batch.at(-1)
      }
      const total = overviewRows.length
      if (!total) {
        setMessage('Chưa có bài nộp để xuất Excel.')
        return
      }
      const { downloadWorkbook, exportWorkbookSheets } =
        await import('../tools/workbook')
      const sheets = [...versions.keys()]
        .sort((a, b) => a - b)
        .map((version) => versions.get(version))
      if (sheets.length > 1) {
        sheets.unshift({
          title: 'Tổng hợp',
          columns: [...exportColumns, 'Phiên bản'],
          rows: overviewRows,
        })
      }
      sheets.unshift(buildStatsSheet(versions, overviewRows))
      downloadWorkbook(
        await exportWorkbookSheets(sheets),
        'quizhub-bai-nop-qua-ma.xlsx',
      )
      setMessage(`Đã xuất ${total} lượt nộp${filtered ? ' theo bộ lọc' : ''}.`)
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setExporting(false)
    }
  }
  return (
    <>
      <Link to="/creator/quizzes">← Đề của tôi</Link>
      <h1>Bài nộp qua mã đề</h1>
      <form
        className="grade-filters code-submission-filters"
        onSubmit={(event) => {
          event.preventDefault()
          apply({ ...draft, name: draft.name.trim() })
        }}
      >
        <label>
          Tên học sinh
          <input
            name="name"
            type="search"
            placeholder="Nhập tên học sinh"
            maxLength={100}
            value={draft.name}
            onChange={change}
            disabled={exporting}
          />
        </label>
        <label>
          Từ ngày nộp (GMT+7)
          <input
            name="from"
            type="date"
            min="0001-01-01"
            max={draft.to || '9999-12-31'}
            value={draft.from}
            onChange={change}
            disabled={exporting}
          />
        </label>
        <label>
          Đến ngày nộp (GMT+7)
          <input
            name="to"
            type="date"
            min={draft.from || '0001-01-01'}
            max="9999-12-31"
            value={draft.to}
            onChange={change}
            disabled={exporting}
          />
        </label>
        <label>
          Điểm từ
          <input
            name="minScore"
            type="number"
            min="0"
            max={draft.maxScore || '10'}
            step="0.01"
            value={draft.minScore}
            onChange={change}
            disabled={exporting}
          />
        </label>
        <label>
          Điểm đến
          <input
            name="maxScore"
            type="number"
            min={draft.minScore || '0'}
            max="10"
            step="0.01"
            value={draft.maxScore}
            onChange={change}
            disabled={exporting}
          />
        </label>
        <button
          className="button button-secondary"
          disabled={exporting || !dirty}
        >
          Lọc bài nộp
        </button>
        <button
          type="button"
          className="button button-secondary"
          disabled={exporting || (!dirty && !filtered)}
          onClick={() => {
            setDraft(emptyFilters)
            apply(emptyFilters)
          }}
        >
          Xóa bộ lọc
        </button>
      </form>
      <CodeSubmissionStats quizId={quizId} filters={filters} />
      <div className="grade-filters code-submission-actions">
        <label>
          Sắp xếp
          <select
            value={sort}
            disabled={exporting}
            onChange={(event) => {
              setSort(event.target.value)
              setPage(0)
              setMessage('')
            }}
          >
            <option value="submitted_desc">Nộp mới nhất trước</option>
            <option value="submitted_asc">Nộp cũ nhất trước</option>
            <option value="score_desc">Điểm cao đến thấp</option>
            <option value="score_asc">Điểm thấp đến cao</option>
          </select>
        </label>
        <button
          type="button"
          className="button"
          onClick={download}
          disabled={exporting || dirty || !query.data?.total || query.isError}
        >
          {exporting ? 'Đang xuất…' : 'Xuất Excel'}
        </button>
      </div>
      <p role="status">{message}</p>
      <QueryState query={query}>
        {(data) => (
          <>
            {data.items.length ? (
              <table className="grade-table">
                <caption>
                  {data.total} lượt đã nộp qua mã đề
                  {filtered ? ' phù hợp' : ''}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Học sinh</th>
                    <th scope="col">Nộp lúc</th>
                    <th scope="col">Phiên bản</th>
                    <th scope="col">Điểm /10</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((attempt) => (
                    <tr key={attempt.attempt_id}>
                      <td>
                        <Link
                          className="grade-student-link"
                          to={`${path}/${attempt.attempt_id}`}
                        >
                          {attempt.student_name}
                        </Link>
                      </td>
                      <td>
                        <Schedule value={attempt.submitted_at} />
                      </td>
                      <td>{attempt.version_no}</td>
                      <td>{attempt.score_10}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState
                title={
                  filtered
                    ? 'Không có bài nộp phù hợp'
                    : 'Chưa có bài nộp trên trang này'
                }
              >
                {filtered
                  ? 'Thay đổi tên, khoảng ngày hoặc khoảng điểm để tìm lượt nộp khác.'
                  : 'Danh sách hiển thị các lượt đã nộp trên phiên bản chia sẻ bằng mã.'}
              </EmptyState>
            )}
            <Pager
              page={page}
              setPage={setPage}
              count={data.total - page * pageSize}
              limit={pageSize + 1}
            />
          </>
        )}
      </QueryState>
    </>
  )
}

function CodeSubmissionDetail({ quizId, attemptId, path }) {
  const params = { p_quiz_id: quizId, p_attempt_id: attemptId }
  const query = useCreatorQuery(
    ['code-submission', quizId, attemptId],
    'get_code_submission',
    params,
  )
  return (
    <>
      <Link to={path}>← Bài nộp qua mã đề</Link>
      <QueryState query={query}>
        {(data) => (
          <SubmissionFeedbackEditor
            key={attemptId}
            saveRpc="save_code_feedback"
            data={data}
            params={params}
            refresh={query.refetch}
          />
        )}
      </QueryState>
    </>
  )
}

export default function CodeSubmissionsPage() {
  const { id, attemptId } = useParams()
  const path = `/creator/quizzes/${id}/submissions`
  return (
    <section className="room-page gradebook assignment-submission">
      {attemptId ? (
        <CodeSubmissionDetail quizId={id} attemptId={attemptId} path={path} />
      ) : (
        <CodeSubmissionList key={id} quizId={id} path={path} />
      )}
    </section>
  )
}
