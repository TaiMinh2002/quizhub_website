import { Button } from '../ui/Button'

export function StructuredAnswerInput({ item, response, onChange, disabled }) {
  if (item.type === 'matching') {
    const pairs = response?.pairs ?? {}
    const right = item.options.filter(({ side }) => side === 'right')
    return (
      <fieldset disabled={disabled}>
        <legend>Ghép từng mục với đáp án tương ứng</legend>
        {item.options
          .filter(({ side }) => side === 'left')
          .map((option) => (
            <label key={option.id}>
              {option.text}
              <select
                value={pairs[option.id] ?? ''}
                onChange={(event) => {
                  const next = { ...pairs }
                  if (event.target.value) next[option.id] = event.target.value
                  else delete next[option.id]
                  onChange(Object.keys(next).length ? { pairs: next } : null)
                }}
              >
                <option value="">Chọn một mục</option>
                {right.map((entry) => (
                  <option
                    key={entry.id}
                    value={entry.id}
                    disabled={
                      entry.id !== pairs[option.id] &&
                      Object.values(pairs).includes(entry.id)
                    }
                  >
                    {entry.text}
                  </option>
                ))}
              </select>
            </label>
          ))}
      </fieldset>
    )
  }
  const byId = new Map(item.options.map((option) => [option.id, option.text]))
  const order = response?.order_ids ?? item.options.map((option) => option.id)
  function move(index, by) {
    const next = [...order]
    const [moved] = next.splice(index, 1)
    next.splice(index + by, 0, moved)
    onChange({ order_ids: next })
  }
  return (
    <fieldset disabled={disabled}>
      <legend>Sắp xếp các mục theo thứ tự đúng</legend>
      <ol>
        {order.map((id, index) => (
          <li key={id}>
            {byId.get(id)}{' '}
            <Button
              type="button"
              variant="secondary"
              disabled={index === 0}
              onClick={() => move(index, -1)}
              aria-label={'Đưa lên ' + byId.get(id)}
            >
              ↑
            </Button>{' '}
            <Button
              type="button"
              variant="secondary"
              disabled={index === order.length - 1}
              onClick={() => move(index, 1)}
              aria-label={'Đưa xuống ' + byId.get(id)}
            >
              ↓
            </Button>
          </li>
        ))}
      </ol>
      {!response && (
        <Button
          type="button"
          variant="secondary"
          onClick={() => onChange({ order_ids: order })}
        >
          Dùng thứ tự này
        </Button>
      )}
    </fieldset>
  )
}

export function StructuredAnswerSummary({ item, answer }) {
  if (!answer) return <p>Chưa trả lời</p>
  const byId = new Map(item.options.map((option) => [option.id, option.text]))
  return item.type === 'ordering' ? (
    <ol>
      {answer.order_ids.map((id) => (
        <li key={id}>{byId.get(id)}</li>
      ))}
    </ol>
  ) : (
    <ul>
      {item.options
        .filter((option) => option.side === 'left')
        .map((option) => (
          <li key={option.id}>
            {option.text} · {byId.get(answer.pairs[option.id]) ?? 'Chưa ghép'}
          </li>
        ))}
    </ul>
  )
}
