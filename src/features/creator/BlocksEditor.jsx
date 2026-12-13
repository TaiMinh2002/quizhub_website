import { Button } from '../../components/ui/Button'
import { newBlock } from './schemas'
export function BlocksEditor({ label, value, onChange, allowEmpty = false }) {
  function update(index, patch) {
    onChange(
      value.map((block, i) => (i === index ? { ...block, ...patch } : block)),
    )
  }
  return (
    <fieldset className="blocks-editor">
      <legend>{label}</legend>
      {value.map((block, index) => (
        <div key={index} className="block-editor">
          <label>
            Kiểu khối {index + 1}
            <select
              value={block.kind}
              onChange={(event) => {
                const next = { kind: event.target.value, text: block.text }
                if (next.kind === 'code') next.language = 'plaintext'
                onChange(value.map((old, i) => (i === index ? next : old)))
              }}
            >
              <option value="text">Văn bản</option>
              <option value="math">LaTeX</option>
              <option value="code">Mã nguồn</option>
            </select>
          </label>
          {block.kind === 'code' && (
            <label>
              Ngôn ngữ
              <select
                value={block.language || 'plaintext'}
                onChange={(event) =>
                  update(index, { language: event.target.value })
                }
              >
                {[
                  'plaintext',
                  'javascript',
                  'java',
                  'python',
                  'sql',
                  'css',
                  'xml',
                ].map((language) => (
                  <option key={language}>{language}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Nội dung khối {index + 1}
            <textarea
              rows={3}
              value={block.text}
              onChange={(event) => update(index, { text: event.target.value })}
            />
          </label>
          <Button
            type="button"
            variant="secondary"
            disabled={!allowEmpty && value.length === 1}
            onClick={() => onChange(value.filter((_, i) => i !== index))}
          >
            Xóa khối {index + 1}
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        disabled={value.length >= 30}
        onClick={() => onChange([...value, newBlock()])}
      >
        Thêm khối nội dung
      </Button>
    </fieldset>
  )
}
