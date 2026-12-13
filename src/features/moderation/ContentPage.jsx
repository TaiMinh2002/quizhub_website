import { useState } from 'react'
import { QueryState, Pager } from '../community/QueryState'
import { useModerationQuery, useModerationAction } from './useModeration'
import { ModerationAction } from './ModerationAction'
export default function ContentPage() {
  const [kind, setKind] = useState('quiz'),
    [status, setStatus] = useState('hidden'),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState(null),
    action = useModerationAction()
  const query = useModerationQuery('list_moderation_content', {
    p_kind: kind,
    p_status: status,
    p_offset: page * 24,
    p_limit: 24,
  })
  return (
    <section>
      <h1>Nội dung kiểm duyệt</h1>
      <p>
        Chỉ đề công khai hoặc nội dung nằm trong phạm vi báo cáo. Không mở quyền
        editor/answer key.
      </p>
      <div className="field-grid">
        <label>
          Loại nội dung
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value)
              setPage(0)
              setSelected(null)
            }}
          >
            <option value="quiz">Đề thi</option>
            <option value="review">Đánh giá</option>
          </select>
        </label>
        <label>
          Trạng thái hiển thị
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(0)
              setSelected(null)
            }}
          >
            <option value="hidden">Đã ẩn</option>
            <option value="visible">Đang hiển thị</option>
          </select>
        </label>
      </div>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.length && <p>Không có nội dung phù hợp.</p>}
            {data.map((row) => (
              <article className="list-card" key={row.id}>
                <h2 className="plain-text">
                  {row.title || 'Đánh giá không có nhận xét'}
                </h2>
                <button
                  className="button button-secondary"
                  onClick={() =>
                    setSelected(selected === row.id ? null : row.id)
                  }
                  aria-expanded={selected === row.id}
                >
                  Xem thao tác
                </button>
                {selected === row.id && (
                  <>
                    <ModerationAction
                      key={`${row.id}-${row.status}`}
                      kind={kind}
                      id={row.id}
                      status={row.status}
                    />
                    {kind === 'quiz' && (
                      <button
                        className="button button-secondary"
                        disabled={action.busy}
                        onClick={async () => {
                          const r = await action.run(
                            'finalize_moderated_quiz',
                            { p_quiz_id: row.id, p_limit: 50 },
                          )
                          if (r.ok)
                            action.setMessage(
                              `Đã chốt ${r.data.finalized} lượt bị thu hồi; còn ${r.data.pending_finalization} lượt chờ.`,
                            )
                        }}
                      >
                        Chốt batch bị thu hồi
                      </button>
                    )}
                  </>
                )}
              </article>
            ))}
            <Pager page={page} setPage={setPage} count={data.length} />
          </>
        )}
      </QueryState>
      <p role="status">{action.message}</p>
    </section>
  )
}
