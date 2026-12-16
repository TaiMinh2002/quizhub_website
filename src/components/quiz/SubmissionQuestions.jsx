import { StructuredAnswerSummary } from './StructuredAnswer'
import { ContentBlocks } from './ContentBlocks'

function SubmittedAnswer({ item }) {
  if (item.type === 'ordering' || item.type === 'matching')
    return <StructuredAnswerSummary item={item} answer={item.response} />
  if (!item.response) return <p>Chưa trả lời</p>
  if (item.type === 'fill_blank') return <p>{item.response.text}</p>
  if (item.type === 'true_false') {
    return <p>{item.response.value ? 'Đúng' : 'Sai'}</p>
  }

  const selected = new Set(item.response.option_ids ?? [])
  return (
    <ul>
      {item.options.map(
        (option, index) =>
          selected.has(option.id) && (
            <li key={option.id}>
              {String.fromCharCode(65 + index)}. {option.text}
            </li>
          ),
      )}
    </ul>
  )
}

export function SubmissionQuestions({ data, renderExtra }) {
  const groups = new Map(data.groups.map((group) => [group.id, group]))
  return (
    <section aria-labelledby="submission-questions" className="result-review">
      <h2 id="submission-questions">Câu trả lời và điểm từng câu</h2>
      {data.items.map((item, index) => {
        const group =
          data.items[index - 1]?.group_id !== item.group_id
            ? groups.get(item.group_id)
            : null
        const outcome =
          item.is_correct == null
            ? ['unanswered', 'Bỏ trống']
            : item.is_correct
              ? ['correct', 'Đúng']
              : ['wrong', 'Sai']
        return (
          <article className="review-card" key={item.id}>
            <div className="exam-row">
              <h3>
                Câu {index + 1}{' '}
                <span data-outcome={outcome[0]}>{outcome[1]}</span>
              </h3>
              <strong>
                {item.earned_points}/{item.points} điểm
              </strong>
            </div>
            {group && (
              <aside className="passage">
                <h4>{group.title}</h4>
                <ContentBlocks blocks={group.blocks} />
              </aside>
            )}
            <ContentBlocks blocks={item.content.blocks} />
            <h4>Câu trả lời của học sinh</h4>
            <SubmittedAnswer item={item} />
            {renderExtra?.(item, index)}
          </article>
        )
      })}
    </section>
  )
}
