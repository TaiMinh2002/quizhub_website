import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useCreatorQuery } from '../creator/useCreator'
import { useTopics } from '../catalog/api'
import { QueryState } from '../community/QueryState'
import { compileRow, makeBatches } from './importRows'
import { MAX_FILE } from './importFormat'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
export default function ImportPage() {
  const { id } = useParams(),
    client = useQueryClient()
  const bank = useCreatorQuery(['bank', id], 'get_my_question_bank', {
    p_bank_id: id,
  })
  const topicQuery = useTopics(bank.data?.bank.subject_id)
  const [rows, setRows] = useState([]),
    [batches, setBatches] = useState(null),
    [skip, setSkip] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  const workerRef = useRef(null),
    timerRef = useRef(null)
  useEffect(
    () => () => {
      workerRef.current?.terminate()
      clearTimeout(timerRef.current)
    },
    [],
  )
  const topics = topicQuery.data || []
  // Compile once per edit, freeze UUIDs and payloads for all retry requests.
  const [compiled, setCompiled] = useState([])
  function preview(next) {
    setRows(next)
    setCompiled(next.map((row) => compileRow(row, topics)))
    setBatches(null)
    setSkip(false)
  }
  async function parse(file) {
    setMessage('')
    setBusy(true)
    setRows([])
    setCompiled([])
    setBatches(null)
    if (!file || !/\.(xlsx|csv)$/i.test(file.name) || file.size > MAX_FILE) {
      setMessage('Chỉ nhận .xlsx hoặc .csv UTF-8, tối đa 2 MB.')
      setBusy(false)
      return
    }
    try {
      if (/\.csv$/i.test(file.name)) {
        const { parseCsv } = await import('./parseCsv')
        const parsed = parseCsv(await file.text())
        preview(parsed)
        if (!parsed.length) setMessage('Tệp CSV không có dòng dữ liệu.')
        return
      }
      const buffer = await file.arrayBuffer()
      const worker = new Worker(
        new URL('./import.worker.js', import.meta.url),
        { type: 'module' },
      )
      workerRef.current = worker
      const parsed = await new Promise((resolve, reject) => {
        timerRef.current = setTimeout(
          () =>
            reject(
              new Error('Phân tích quá 10 giây; hãy giảm kích thước file.'),
            ),
          10000,
        )
        worker.onmessage = (e) =>
          e.data.error ? reject(new Error(e.data.error)) : resolve(e.data.rows)
        worker.onerror = () =>
          reject(new Error('Không thể phân tích workbook.'))
        worker.postMessage(buffer, [buffer])
      })
      preview(parsed)
      if (!parsed.length) setMessage('Workbook không có dòng dữ liệu.')
    } catch (e) {
      setMessage(e.message)
    } finally {
      workerRef.current?.terminate()
      clearTimeout(timerRef.current)
      setBusy(false)
    }
  }
  async function importRows() {
    if (busy) return
    const work =
      batches || makeBatches(compiled.filter((row) => !row.errors.length))
    setBatches(work)
    setBusy(true)
    setMessage('')
    try {
      for (const batch of work) {
        if (batch.done) continue
        await rpc('import_questions', {
          p_bank_id: id,
          p_rows: batch.rows,
          p_client_batch_id: batch.id,
        })
        batch.done = true
        setBatches([...work])
      }
      setMessage('Đã nhập tất cả batch hợp lệ.')
    } catch (e) {
      setMessage(
        `${errorMessage(e)} Các batch đã xong được giữ; bấm thử lại để tiếp tục, không tạo trùng.`,
      )
    } finally {
      setBusy(false)
      await client.invalidateQueries({ queryKey: ['creator'] })
    }
  }
  const errors = compiled.filter((row) => row.errors.length).length,
    valid = compiled.length - errors
  return (
    <section>
      <Link to={`/creator/banks/${id}`}>← Ngân hàng</Link>
      <h1>Nhập câu hỏi Excel hoặc CSV</h1>
      <p>
        File được xử lý trên máy, không tải workbook lên Storage. Tối đa 2 MB,
        500 dòng, 50 câu/batch. Không nhập nhóm đọc hiểu.
      </p>
      <QueryState query={bank}>
        {(data) =>
          data.bank.archived_at ? (
            <p>Ngân hàng đã lưu trữ.</p>
          ) : (
            <QueryState query={topicQuery}>
              {() => (
                <>
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={async () => {
                      try {
                        const x = await import('./workbook')
                        x.downloadWorkbook(
                          await x.createTemplate(),
                          'quizhub-template.xlsx',
                        )
                      } catch (e) {
                        setMessage(e.message)
                      }
                    }}
                  >
                    Tải template .xlsx
                  </button>
                  <label>
                    Chọn workbook
                    <input
                      type="file"
                      accept=".xlsx,.csv"
                      disabled={busy || Boolean(batches)}
                      onChange={(e) => void parse(e.target.files[0])}
                    />
                  </label>
                  <p>
                    {valid} dòng hợp lệ · {errors} dòng lỗi
                  </p>
                  <p role="status">{message}</p>
                  {rows.map((row, index) => (
                    <details key={row.number} className="list-card">
                      <summary>
                        Dòng {row.number}:{' '}
                        {compiled[index]?.errors.length ? 'Cần sửa' : 'Hợp lệ'}{' '}
                        — {row.raw.question.slice(0, 70)}
                      </summary>
                      <ul>
                        {compiled[index]?.errors.map((e, i) => (
                          <li key={i}>{e}</li>
                        ))}
                      </ul>
                      <div className="field-grid">
                        {Object.entries(row.raw).map(([key, value]) => (
                          <label key={key}>
                            {key}
                            <input
                              value={value}
                              disabled={busy || Boolean(batches)}
                              onChange={(e) =>
                                preview(
                                  rows.map((r, i) =>
                                    i === index
                                      ? {
                                          ...r,
                                          raw: {
                                            ...r.raw,
                                            [key]: e.target.value,
                                          },
                                          parseErrors: r.parseErrors.filter(
                                            (error) =>
                                              !error.startsWith(`${key}:`),
                                          ),
                                        }
                                      : r,
                                  ),
                                )
                              }
                            />
                          </label>
                        ))}
                      </div>
                    </details>
                  ))}
                  {errors > 0 && (
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={skip}
                        disabled={Boolean(batches)}
                        onChange={(e) => setSkip(e.target.checked)}
                      />
                      Tôi xác nhận bỏ qua {errors} dòng lỗi, chỉ nhập {valid}{' '}
                      dòng hợp lệ.
                    </label>
                  )}
                  {Boolean(rows.length) && (
                    <button
                      className="button"
                      disabled={
                        busy ||
                        !valid ||
                        (errors > 0 && !skip) ||
                        batches?.every((b) => b.done)
                      }
                      onClick={importRows}
                    >
                      {batches
                        ? 'Thử lại batch chưa hoàn tất'
                        : 'Xác nhận nhập câu hợp lệ'}
                    </button>
                  )}
                  {batches && (
                    <ul aria-label="Tiến độ nhập">
                      {batches.map((batch, index) => (
                        <li key={batch.id}>
                          Batch {index + 1}: {batch.rows.length} câu —{' '}
                          {batch.done
                            ? 'Đã hoàn tất'
                            : 'Chưa xác nhận hoàn tất'}
                        </li>
                      ))}
                    </ul>
                  )}
                  {batches && (
                    <p>
                      Đã nhập{' '}
                      {batches
                        .filter((b) => b.done)
                        .reduce((n, b) => n + b.rows.length, 0)}
                      /{valid} câu. Không đóng trang khi cần retry; receipt DB
                      giữ retry cùng batch an toàn. Để chọn file mới, quay về
                      ngân hàng.
                    </p>
                  )}
                </>
              )}
            </QueryState>
          )
        }
      </QueryState>
    </section>
  )
}
