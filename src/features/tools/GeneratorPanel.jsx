import { useState } from 'react'
import { useCreatorAction } from '../creator/useCreator'
import { rpc } from '../../lib/rpc'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
export function GeneratorPanel({
  quizId,
  bankId,
  revision,
  dirty,
  topics,
  onReload,
}) {
  const [counts, setCounts] = useState({ easy: 5, medium: 3, hard: 2 }),
    [selected, setSelected] = useState([]),
    [confirm, setConfirm] = useState(false),
    [shortage, setShortage] = useState(null)
  const action = useCreatorAction()
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0)
  async function generate() {
    if (action.busy) return
    const result = await action.run(() =>
      rpc('generate_draft_items', {
        p_quiz_id: quizId,
        p_bank_id: bankId,
        p_easy_count: counts.easy,
        p_medium_count: counts.medium,
        p_hard_count: counts.hard,
        p_expected_revision: revision,
        p_topic_ids: selected,
      }),
    )
    if (result.ok) {
      setConfirm(false)
      if (result.data.ok === false) setShortage(result.data.missing)
      else {
        setShortage(null)
        await onReload()
        action.setMessage(
          `Đã tạo draft ${result.data.selected_count} câu. Chưa xuất bản.`,
        )
      }
    }
  }
  return (
    <details className="list-card">
      <summary>Sinh đề ngẫu nhiên từ ngân hàng đã chọn</summary>
      <p>
        Thay toàn bộ câu trong draft đã lưu. Không lấy nhóm đọc hiểu, không
        trùng câu. Nếu thiếu ở bất kỳ độ khó nào, giữ nguyên draft.
      </p>
      {dirty && (
        <p role="status">
          Hãy lưu draft trước khi sinh đề để giữ cấu hình đang sửa.
        </p>
      )}
      <div className="field-grid">
        {Object.entries({ easy: 'Dễ', medium: 'Vừa', hard: 'Khó' }).map(
          ([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min={0}
                max={100}
                value={counts[key]}
                onChange={(e) =>
                  setCounts({ ...counts, [key]: Number(e.target.value) })
                }
              />
            </label>
          ),
        )}
      </div>
      <fieldset className="generator-topics">
        <legend>Giới hạn chủ đề (không chọn = tất cả)</legend>
        {topics.map((t) => (
          <label className="checkbox-label" key={t.id}>
            <input
              type="checkbox"
              checked={selected.includes(t.id)}
              onChange={(e) =>
                setSelected(
                  e.target.checked
                    ? [...selected, t.id]
                    : selected.filter((id) => id !== t.id),
                )
              }
            />
            {t.name}
          </label>
        ))}
      </fieldset>
      <button
        className="button"
        type="button"
        disabled={
          action.busy ||
          dirty ||
          !bankId ||
          total < 1 ||
          total > 100 ||
          Object.values(counts).some((n) => !Number.isInteger(n) || n < 0)
        }
        onClick={() => setConfirm(true)}
      >
        Sinh {total} câu
      </button>
      {shortage && (
        <p role="alert">
          Thiếu: {shortage.easy} dễ, {shortage.medium} vừa, {shortage.hard} khó.
          Hãy giảm số lượng hoặc bổ sung câu độc lập.
        </p>
      )}
      <p role="status">{action.message}</p>
      <ConfirmDialog
        open={confirm}
        title="Thay toàn bộ câu trong draft?"
        onCancel={() => {
          if (!action.busy) setConfirm(false)
        }}
        onConfirm={generate}
      >
        <p>
          Chọn chính xác {total} câu từ ngân hàng. Version đã xuất bản và kết
          quả cũ được giữ.
        </p>
      </ConfirmDialog>
    </details>
  )
}
