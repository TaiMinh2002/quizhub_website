import { StructuredAnswerSummary } from './StructuredAnswer'
import { ContentBlocks } from './ContentBlocks'
export function QuestionPreview({
  question,
  group,
  index,
  showAnswer = false,
  answerLabel = 'Đáp án và lời giải (chỉ tác giả)',
}) {
  const key = question.answer_key
  return (
    <article className="question-preview">
      {group && (
        <aside className="passage">
          <h3>{group.title}</h3>
          <ContentBlocks blocks={group.passage_blocks} />
        </aside>
      )}
      <p className="eyebrow">
        CÂU {index + 1} · {question.points_override ?? question.points} ĐIỂM
      </p>
      <ContentBlocks blocks={question.content.blocks} />
      {question.options?.length > 0 && (
        <ol type="A">
          {question.options.map((option) => (
            <li key={option.id}>
              {option.text}
              {showAnswer && key?.option_ids?.includes(option.id) && (
                <strong> — Đáp án đúng</strong>
              )}
            </li>
          ))}
        </ol>
      )}
      {showAnswer && (
        <details>
          <summary>{answerLabel}</summary>
          {['matching', 'ordering'].includes(question.type) && (
            <StructuredAnswerSummary item={question} answer={key} />
          )}
          {question.type === 'true_false' && (
            <p>{key?.value ? 'Đúng' : 'Sai'}</p>
          )}
          {question.type === 'fill_blank' && (
            <p>{key?.accepted?.join(' / ')}</p>
          )}
          <ContentBlocks blocks={question.explanation} />
        </details>
      )}
    </article>
  )
}
