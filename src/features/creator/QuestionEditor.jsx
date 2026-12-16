import { StructuredQuestionEditor } from './StructuredQuestionEditor'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  questionSchema,
  emptyQuestion,
  questionForType,
  questionTypes,
  difficulties,
  newOption,
} from './schemas'
import { BlocksEditor } from './BlocksEditor'
import { Button } from '../../components/ui/Button'
import { QuestionPreview } from '../../components/quiz/QuestionPreview'
export function QuestionEditor({
  question,
  topics,
  groups,
  onSave,
  busy,
  onCancel,
  submitLabel = 'Lưu câu hỏi',
  expandedOptions = Boolean(question?.id),
}) {
  const defaults = question
    ? Object.fromEntries(
        Object.keys(emptyQuestion()).map((key) => [key, question[key]]),
      )
    : emptyQuestion()
  const { register, control, setValue, handleSubmit } = useForm({
    defaultValues: defaults,
    resolver: zodResolver(questionSchema),
  })
  const value = useWatch({ control })
  const [issues, setIssues] = useState([])
  const [tagInput, setTagInput] = useState(defaults.tags.join(', '))
  function set(name, next) {
    setValue(name, next, { shouldDirty: true })
  }
  function selectAnswer(id, checked) {
    set('answer_key', {
      option_ids:
        value.type === 'single_choice'
          ? [id]
          : checked
            ? [...value.answer_key.option_ids, id]
            : value.answer_key.option_ids.filter((item) => item !== id),
    })
  }
  async function submit(data) {
    setIssues([])
    await onSave(data)
  }
  function invalid() {
    const result = questionSchema.safeParse(value)
    setIssues(
      result.error?.issues.map((issue) => issue.message) || [
        'Kiểm tra lại thông tin.',
      ],
    )
  }
  return (
    <form
      className="form-panel question-form"
      onSubmit={handleSubmit(submit, invalid)}
    >
      <h2>{question ? 'Sửa câu hỏi' : 'Thêm câu hỏi'}</h2>
      <label>
        Loại câu hỏi
        <select
          value={value.type}
          onChange={(event) => {
            const next = questionForType(event.target.value, value)
            for (const [key, entry] of Object.entries(next)) set(key, entry)
          }}
        >
          {Object.entries(questionTypes).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <BlocksEditor
        label="Nội dung câu hỏi"
        allowMedia
        value={value.content.blocks}
        onChange={(blocks) => set('content', { blocks })}
      />
      {['matching', 'ordering'].includes(value.type) && (
        <StructuredQuestionEditor value={value} set={set} />
      )}
      {value.type.includes('choice') && (
        <fieldset>
          <legend>Phương án và đáp án đúng</legend>
          {value.options.map((option, index) => (
            <div className="option-editor" key={option.id}>
              <label className="checkbox-label">
                <input
                  type={value.type === 'single_choice' ? 'radio' : 'checkbox'}
                  name="correct-option"
                  checked={value.answer_key.option_ids.includes(option.id)}
                  onChange={(event) =>
                    selectAnswer(option.id, event.target.checked)
                  }
                />
                Đáp án {index + 1}
              </label>
              <label className="sr-only" htmlFor={`option-${option.id}`}>
                Nội dung phương án {index + 1}
              </label>
              <input
                id={`option-${option.id}`}
                maxLength={500}
                value={option.text}
                onChange={(event) =>
                  set(
                    'options',
                    value.options.map((entry, i) =>
                      i === index
                        ? { ...entry, text: event.target.value }
                        : entry,
                    ),
                  )
                }
              />
              <Button
                type="button"
                variant="secondary"
                disabled={value.options.length <= 2}
                onClick={() => {
                  set(
                    'options',
                    value.options.filter((_, i) => i !== index),
                  )
                  set('answer_key', {
                    option_ids: value.answer_key.option_ids.filter(
                      (id) => id !== option.id,
                    ),
                  })
                }}
              >
                Xóa phương án {index + 1}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            disabled={
              value.options.length >= (value.type === 'single_choice' ? 6 : 8)
            }
            onClick={() => set('options', [...value.options, newOption()])}
          >
            Thêm phương án
          </Button>
        </fieldset>
      )}
      {value.type === 'true_false' && (
        <label>
          Đáp án đúng
          <select
            value={String(value.answer_key.value)}
            onChange={(event) =>
              set('answer_key', { value: event.target.value === 'true' })
            }
          >
            <option value="true">Đúng</option>
            <option value="false">Sai</option>
          </select>
        </label>
      )}
      {value.type === 'fill_blank' && (
        <fieldset>
          <legend>Đáp án chấp nhận</legend>
          {value.answer_key.accepted.map((answer, index) => (
            <div className="search-row" key={index}>
              <label>
                Đáp án chấp nhận {index + 1}
                <input
                  maxLength={200}
                  value={answer}
                  onChange={(event) =>
                    set('answer_key', {
                      ...value.answer_key,
                      accepted: value.answer_key.accepted.map((entry, i) =>
                        i === index ? event.target.value : entry,
                      ),
                    })
                  }
                />
              </label>
              <Button
                type="button"
                variant="secondary"
                disabled={value.answer_key.accepted.length === 1}
                onClick={() =>
                  set('answer_key', {
                    ...value.answer_key,
                    accepted: value.answer_key.accepted.filter(
                      (_, i) => i !== index,
                    ),
                  })
                }
              >
                Xóa đáp án {index + 1}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="secondary"
            disabled={value.answer_key.accepted.length >= 10}
            onClick={() =>
              set('answer_key', {
                ...value.answer_key,
                accepted: [...value.answer_key.accepted, ''],
              })
            }
          >
            Thêm đáp án chấp nhận
          </Button>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={value.answer_key.case_sensitive}
              onChange={(event) =>
                set('answer_key', {
                  ...value.answer_key,
                  case_sensitive: event.target.checked,
                })
              }
            />
            Phân biệt hoa/thường
          </label>
        </fieldset>
      )}
      <details open={expandedOptions}>
        <summary>Điểm, phân loại và lời giải (tùy chọn)</summary>
        <div className="field-grid">
          <label>
            Độ khó
            <select {...register('difficulty')}>
              {Object.entries(difficulties).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Điểm
            <input
              type="number"
              min={1}
              max={100}
              {...register('points', { valueAsNumber: true })}
            />
          </label>
          <label>
            Chủ đề
            <select
              value={value.topic_id || ''}
              onChange={(event) => set('topic_id', event.target.value || null)}
            >
              <option value="">Không có</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nhóm đọc hiểu
            <select
              value={value.group_id || ''}
              onChange={(event) => set('group_id', event.target.value || null)}
            >
              <option value="">Câu độc lập</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Tags (phân cách bằng dấu phẩy)
          <input
            value={tagInput}
            onChange={(event) => {
              setTagInput(event.target.value)
              set(
                'tags',
                event.target.value
                  .split(',')
                  .map((tag) => tag.trim())
                  .filter(Boolean),
              )
            }}
          />
        </label>
        <BlocksEditor
          label="Lời giải (chỉ tác giả và review được phép)"
          allowEmpty
          value={value.explanation}
          onChange={(blocks) => set('explanation', blocks)}
        />
      </details>
      {issues.length > 0 && (
        <ul role="alert">
          {issues.map((issue, index) => (
            <li key={index}>{issue}</li>
          ))}
        </ul>
      )}
      <details>
        <summary>Xem trước câu hỏi</summary>
        <QuestionPreview
          question={value}
          group={groups.find((group) => group.id === value.group_id)}
          index={0}
          showAnswer
        />
      </details>
      <div className="hero-actions">
        <Button disabled={busy}>{busy ? 'Đang lưu…' : submitLabel}</Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Đóng trình sửa
        </Button>
      </div>
    </form>
  )
}
