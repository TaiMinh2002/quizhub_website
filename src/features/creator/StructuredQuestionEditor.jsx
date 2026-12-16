import { Button } from '../../components/ui/Button'
import { newOption } from './schemas'

export function StructuredQuestionEditor({ value, set }) {
  const matching = value.type === 'matching'
  const left = matching
    ? value.options.filter(({ side }) => side === 'left')
    : value.options
  const right = matching
    ? value.options.filter(({ side }) => side === 'right')
    : []
  const byId = new Map(right.map((option) => [option.id, option]))
  const rows = matching
    ? left.map((option) => [
        option,
        byId.get(value.answer_key.pairs[option.id]),
      ])
    : value.answer_key.order_ids.map((id) => [
        left.find((option) => option.id === id),
      ])
  function update(next) {
    set('options', next.flat())
    set(
      'answer_key',
      matching
        ? {
            pairs: Object.fromEntries(
              next.map(([first, second]) => [first.id, second.id]),
            ),
          }
        : { order_ids: next.map(([first]) => first.id) },
    )
  }
  return (
    <fieldset>
      <legend>{matching ? 'Các cặp đúng' : 'Các mục theo thứ tự đúng'}</legend>
      {rows.map((row, index) => (
        <div className="field-grid" key={row[0].id}>
          {row.map((item, column) => (
            <label key={item.id}>
              {matching ? (column === 0 ? 'Vế trái' : 'Vế phải') : 'Mục'}{' '}
              {index + 1}
              <input
                value={item.text}
                maxLength={500}
                onChange={(event) =>
                  update(
                    rows.map((old, i) =>
                      i !== index
                        ? old
                        : old.map((entry, j) =>
                            j === column
                              ? { ...entry, text: event.target.value }
                              : entry,
                          ),
                    ),
                  )
                }
              />
            </label>
          ))}
          <Button
            type="button"
            variant="secondary"
            disabled={rows.length <= 2}
            onClick={() => update(rows.filter((_, i) => i !== index))}
          >
            Xóa {matching ? 'cặp' : 'mục'} {index + 1}
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        disabled={rows.length >= (matching ? 4 : 8)}
        onClick={() =>
          update([
            ...rows,
            matching
              ? [
                  { ...newOption(), side: 'left' },
                  { ...newOption(), side: 'right' },
                ]
              : [newOption()],
          ])
        }
      >
        {matching ? 'Thêm cặp' : 'Thêm mục'}
      </Button>
    </fieldset>
  )
}
