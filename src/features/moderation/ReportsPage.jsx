import { useState } from 'react'
import { useModerationQuery, useModerationAction } from './useModeration'
import { QueryState, Pager } from '../community/QueryState'
import { reasons } from '../community/reasons'
import { ContentBlocks } from '../../components/quiz/ContentBlocks'
import { ModerationAction } from './ModerationAction'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
const statuses = {
  open: 'Mới',
  in_review: 'Đang xem xét',
  resolved: 'Đã xử lý',
  rejected: 'Bác bỏ',
}
function ReportDetail({ id }) {
  const query = useModerationQuery('get_moderation_report', {
      p_report_id: id,
    }),
    [status, setStatus] = useState('in_review'),
    [resolution, setResolution] = useState(''),
    [confirmation, setConfirmation] = useState(null),
    action = useModerationAction()
  return (
    <QueryState query={query}>
      {(data) => (
        <section className="list-card">
          <h2>{data.quiz.title}</h2>
          <p>
            {reasons[data.reason]} · {statuses[data.status]}
          </p>
          <p className="plain-text">{data.details}</p>
          {data.resolution && <p>Ghi nhận: {data.resolution}</p>}
          {data.target_type === 'version_item' && data.context && (
            <>
              <h3>Câu được báo cáo</h3>
              {data.context.group && (
                <ContentBlocks blocks={data.context.group.passage_blocks} />
              )}
              <ContentBlocks blocks={data.context.content.blocks} />
              <ul>
                {data.context.options.map((o) => (
                  <li key={o.id}>{o.text}</li>
                ))}
              </ul>
              <p>
                Bản xem xét không chứa đáp án; yêu cầu tác giả kiểm tra nếu cần
                sửa key.
              </p>
            </>
          )}
          {data.target_type === 'review' && data.context && (
            <>
              <h3>Đánh giá được báo cáo</h3>
              <p>{data.context.rating}/5</p>
              <p className="plain-text">{data.context.comment}</p>
              {data.context.deleted ? (
                <p>Người viết đã xóa đánh giá.</p>
              ) : (
                <ModerationAction
                  key={`${data.context.id}-${data.context.status}`}
                  kind="review"
                  id={data.context.id}
                  status={data.context.status}
                />
              )}
            </>
          )}
          <details>
            <summary>Ẩn/khôi phục toàn bộ đề</summary>
            <ModerationAction
              key={`${data.quiz.id}-${data.quiz.moderation_status}`}
              kind="quiz"
              id={data.quiz.id}
              status={data.quiz.moderation_status}
            />
          </details>
          <form
            className="form-panel"
            onSubmit={(e) => {
              e.preventDefault()
              setConfirmation({
                status,
                resolution: resolution.trim(),
                expectedStatus: data.status,
              })
            }}
          >
            <h3>Cập nhật báo cáo</h3>
            <label>
              Trạng thái tiếp theo
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {Object.entries(statuses).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Lý do xử lý (người báo cáo sẽ thấy)
              <textarea
                required
                minLength={5}
                maxLength={1000}
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
              />
            </label>
            <button
              className="button"
              disabled={action.busy || resolution.trim().length < 5}
            >
              Cập nhật báo cáo
            </button>
            <p role="status">{!confirmation && action.message}</p>
          </form>
          <ConfirmDialog
            open={Boolean(confirmation)}
            busy={action.busy}
            title="Xác nhận cập nhật báo cáo?"
            onCancel={() => {
              if (!action.busy) setConfirmation(null)
            }}
            onConfirm={async () => {
              if (!confirmation) return
              const r = await action.run('resolve_report', {
                p_report_id: id,
                p_status: confirmation.status,
                p_resolution: confirmation.resolution,
                p_expected_status: confirmation.expectedStatus,
              })
              if (r.ok) {
                setConfirmation(null)
                setResolution('')
              } else if (r.code === 'REVISION_CONFLICT') setConfirmation(null)
            }}
          >
            <p>
              {statuses[confirmation?.expectedStatus]} →{' '}
              {statuses[confirmation?.status]} — {confirmation?.resolution}
            </p>
            <p>
              Việc cập nhật báo cáo và việc ẩn nội dung là hai thao tác riêng,
              đều được ghi nhật ký.
            </p>
            {confirmation && action.message && (
              <p role="alert">{action.message}</p>
            )}
          </ConfirmDialog>
        </section>
      )}
    </QueryState>
  )
}
export default function ReportsPage() {
  const [page, setPage] = useState(0),
    [status, setStatus] = useState('open'),
    [type, setType] = useState(''),
    [selected, setSelected] = useState(null)
  const query = useModerationQuery('list_admin_reports', {
    p_offset: page * 24,
    p_limit: 24,
    p_status: status || null,
    p_target_type: type || null,
  })
  return (
    <section>
      <h1>Hàng đợi báo cáo</h1>
      <div className="field-grid">
        <label>
          Lọc trạng thái
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(0)
              setSelected(null)
            }}
          >
            <option value="">Tất cả</option>
            {Object.entries(statuses).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Loại nội dung
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value)
              setPage(0)
              setSelected(null)
            }}
          >
            <option value="">Tất cả</option>
            <option value="quiz">Đề thi</option>
            <option value="version_item">Câu hỏi</option>
            <option value="review">Đánh giá</option>
          </select>
        </label>
      </div>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.length && <p>Không có báo cáo phù hợp.</p>}
            {data.map((r) => (
              <article key={r.id} className="list-card">
                <h2>{reasons[r.reason]}</h2>
                <p>
                  {statuses[r.status]} ·{' '}
                  {new Date(r.created_at).toLocaleString('vi-VN')}
                </p>
                <p className="plain-text">{r.details}</p>
                <button
                  className="button button-secondary"
                  onClick={() => setSelected(r.id)}
                  aria-expanded={selected === r.id}
                >
                  Xem báo cáo
                </button>
              </article>
            ))}
            <Pager page={page} setPage={setPage} count={data.length} />
          </>
        )}
      </QueryState>
      {selected && <ReportDetail key={selected} id={selected} />}
    </section>
  )
}
