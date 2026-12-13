import { useState } from 'react'
import { BlocksEditor } from './BlocksEditor'
import { blocksSchema, newBlock } from './schemas'
import { Button } from '../../components/ui/Button'
export function GroupEditor({ group, onSave, onCancel, busy }) {
  const [title, setTitle] = useState(group?.title || ''),
    [blocks, setBlocks] = useState(group?.passage_blocks || [newBlock()]),
    [error, setError] = useState('')
  async function save(event) {
    event.preventDefault()
    const parsed = blocksSchema(20000).safeParse(blocks)
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      return
    }
    setError('')
    await onSave(title, parsed.data)
  }
  return (
    <form className="form-panel" onSubmit={save}>
      <h2>{group ? 'Sửa nhóm đọc hiểu' : 'Tạo nhóm đọc hiểu'}</h2>
      <label>
        Tên nhóm
        <input
          required
          minLength={2}
          maxLength={150}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <BlocksEditor
        label="Nội dung đọc hiểu dùng chung"
        value={blocks}
        onChange={setBlocks}
      />
      {error && <p role="alert">{error}</p>}
      <div className="hero-actions">
        <Button disabled={busy}>Lưu nhóm</Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Đóng trình sửa nhóm
        </Button>
      </div>
    </form>
  )
}
