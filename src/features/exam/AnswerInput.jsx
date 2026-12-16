import { StructuredAnswerInput } from '../../components/quiz/StructuredAnswer'
export function AnswerInput({ item, value, onChange, disabled = false }) {
  const response = value?.response ?? null
  if (item.type === 'ordering' || item.type === 'matching')
    return <StructuredAnswerInput {...{ item, response, onChange, disabled }} />
  if (item.type === 'single_choice' || item.type === 'multiple_choice')
    return (
      <fieldset disabled={disabled} className="answer-options">
        <legend>
          Chọn {item.type === 'single_choice' ? 'một đáp án' : 'các đáp án'}
        </legend>
        {item.options.map((option, index) => (
          <label className="answer-option" key={option.id}>
            <input
              type={item.type === 'single_choice' ? 'radio' : 'checkbox'}
              name={`answer-${item.id}`}
              aria-label={`${String.fromCharCode(65 + index)}. ${option.text}`}
              checked={response?.option_ids?.includes(option.id) || false}
              onChange={(event) => {
                const ids =
                  item.type === 'single_choice'
                    ? [option.id]
                    : event.target.checked
                      ? [...(response?.option_ids || []), option.id]
                      : (response?.option_ids || []).filter(
                          (id) => id !== option.id,
                        )
                onChange(ids.length ? { option_ids: ids } : null)
              }}
            />
            <span>
              <b className="option-letter">
                {String.fromCharCode(65 + index)}
                <span>.</span>
              </b>{' '}
              {option.text}
            </span>
          </label>
        ))}
      </fieldset>
    )
  if (item.type === 'true_false')
    return (
      <fieldset disabled={disabled} className="answer-options">
        <legend>Chọn Đúng hoặc Sai</legend>
        {[true, false].map((answer) => (
          <label className="answer-option" key={String(answer)}>
            <input
              type="radio"
              name={`answer-${item.id}`}
              checked={response?.value === answer}
              onChange={() => onChange({ value: answer })}
            />
            <span>{answer ? 'Đúng' : 'Sai'}</span>
          </label>
        ))}
      </fieldset>
    )
  return (
    <label className="fill-answer">
      Câu trả lời
      <input
        disabled={disabled}
        placeholder="Nhập câu trả lời của bạn"
        maxLength={200}
        autoComplete="off"
        value={response?.text ?? ''}
        onChange={(event) =>
          onChange(
            event.target.value.trim() ? { text: event.target.value } : null,
          )
        }
      />
    </label>
  )
}
