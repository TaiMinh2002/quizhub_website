import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  questionSchema,
  emptyQuestion,
  questionForType,
  defaultConfig,
  configSchema,
  moveQuestionBlock,
  dropQuestionBlock,
  normalizeAnswer,
} from '../../src/features/creator/schemas'
import { QuestionEditor } from '../../src/features/creator/QuestionEditor'
import { ContentBlocks } from '../../src/components/quiz/ContentBlocks'
function valid(type = 'single_choice') {
  const base = questionForType(type, emptyQuestion())
  base.content.blocks[0].text = 'Câu hỏi có nội dung'
  base.options.forEach((option, index) => {
    option.text = `Đáp án ${index + 1}`
  })
  if (type.includes('choice'))
    base.answer_key.option_ids = base.options
      .slice(0, type === 'single_choice' ? 1 : 2)
      .map((option) => option.id)
  if (type === 'fill_blank') base.answer_key.accepted = ['Hà Nội']
  return base
}
describe('authoring validation and group ordering', () => {
  it.each(['single_choice', 'multiple_choice', 'true_false', 'fill_blank'])(
    'accepts a valid %s question',
    (type) => {
      expect(questionSchema.safeParse(valid(type)).success).toBe(true)
    },
  )
  it('rejects missing keys, duplicate options and multiple-choice with no incorrect option', () => {
    const single = valid()
    single.answer_key.option_ids = []
    expect(questionSchema.safeParse(single).success).toBe(false)
    const duplicate = valid()
    duplicate.options[1].text = duplicate.options[0].text + ' '
    expect(questionSchema.safeParse(duplicate).success).toBe(false)
    const multiple = valid('multiple_choice')
    multiple.answer_key.option_ids = multiple.options.map((option) => option.id)
    expect(questionSchema.safeParse(multiple).success).toBe(false)
  })
  it('normalizes Unicode and whitespace without dropping Vietnamese accents', () => {
    expect(normalizeAnswer('  HÀ  NỘI\n')).toBe('hà nội')
    expect(normalizeAnswer('ha noi')).not.toBe(normalizeAnswer('Hà Nội'))
    const fill = valid('fill_blank')
    fill.answer_key.accepted = ['Hà Nội', '  HÀ NỘI ']
    expect(questionSchema.safeParse(fill).success).toBe(false)
  })
  it('requires finite close dates for delayed review and timed exams to have duration', () => {
    const config = { ...defaultConfig(crypto.randomUUID()), title: 'Đề mẫu' }
    expect(configSchema.safeParse(config).success).toBe(true)
    expect(
      configSchema.safeParse({ ...config, review_policy: 'after_close' })
        .success,
    ).toBe(false)
    expect(configSchema.safeParse({ ...config, mode: 'exam' }).success).toBe(
      false,
    )
  })
  it('moves a passage group as one block and keeps child order', () => {
    const items = [
      { id: 'a', group_id: null },
      { id: 'b', group_id: 'passage' },
      { id: 'c', group_id: 'passage' },
      { id: 'd', group_id: null },
    ]
    expect(moveQuestionBlock(items, 2, -1).map((item) => item.id)).toEqual([
      'b',
      'c',
      'a',
      'd',
    ])
    expect(moveQuestionBlock(items, 1, 1).map((item) => item.id)).toEqual([
      'a',
      'd',
      'b',
      'c',
    ])
  })
})
it('renders text/code as inert content and refuses trusted KaTeX links', async () => {
  const { container } = render(
    <ContentBlocks
      blocks={[
        { kind: 'text', text: '<img src=x onerror=alert(1)>' },
        {
          kind: 'code',
          language: 'javascript',
          text: '<script>alert(1)</script>',
        },
        { kind: 'math', text: '\\href{javascript:alert(1)}{click}' },
      ]}
    />,
  )
  await waitFor(() =>
    expect(container.querySelector('.math-block')).not.toBeNull(),
  )
  await waitFor(() => expect(container.querySelector('.hljs')).not.toBeNull())
  expect(
    container.querySelector('script,img,a[href^="javascript:"]'),
  ).toBeNull()
  expect(container.textContent).toContain('<script>alert(1)</script>')
})
it('question editor switches types and submits a valid owner payload without extra fields', async () => {
  const save = vi.fn().mockResolvedValue(undefined)
  render(
    <QuestionEditor
      topics={[]}
      groups={[]}
      onSave={save}
      onCancel={vi.fn()}
      busy={false}
    />,
  )
  fireEvent.change(screen.getByLabelText('Loại câu hỏi'), {
    target: { value: 'true_false' },
  })
  fireEvent.change(screen.getByLabelText('Nội dung khối 1'), {
    target: { value: 'JavaScript chạy được trong trình duyệt.' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu câu hỏi' }))
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
  expect(save.mock.calls[0][0]).toMatchObject({
    type: 'true_false',
    options: [],
    answer_key: { value: true },
  })
  expect(save.mock.calls[0][0]).not.toHaveProperty('owner_id')
})

it('drag/drop keeps passage children together before or after a target', () => {
  const items = [
    { id: 'a', group_id: null },
    { id: 'b', group_id: 'g' },
    { id: 'c', group_id: 'g' },
    { id: 'd', group_id: null },
  ]
  expect(dropQuestionBlock(items, 'c', 'a').map((item) => item.id)).toEqual([
    'b',
    'c',
    'a',
    'd',
  ])
  expect(
    dropQuestionBlock(items, 'b', 'd', true).map((item) => item.id),
  ).toEqual(['a', 'd', 'b', 'c'])
  expect(dropQuestionBlock(items, 'unknown', 'a')).toBe(items)
})
