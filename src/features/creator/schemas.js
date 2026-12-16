import { z } from 'zod'
// Disable code generation/probing under the production script-src policy.
z.config({ jitless: true })
import { questionTypes, difficulties } from '../../lib/quizTypes'
export { questionTypes, difficulties } from '../../lib/quizTypes'
export const newBlock = () => ({ kind: 'text', text: '' })
export const newOption = () => ({ id: crypto.randomUUID(), text: '' })
export const emptyQuestion = () => ({
  type: 'single_choice',
  content: { blocks: [newBlock()] },
  options: [newOption(), newOption()],
  answer_key: { option_ids: [] },
  explanation: [],
  difficulty: 'easy',
  points: 1,
  topic_id: null,
  group_id: null,
  tags: [],
})
export function questionForType(type, previous) {
  if (type === 'ordering') {
    const options = [newOption(), newOption()]
    return {
      ...previous,
      type,
      options,
      answer_key: { order_ids: options.map((option) => option.id) },
    }
  }
  if (type === 'matching') {
    const left = [newOption(), newOption()].map((option) => ({
      ...option,
      side: 'left',
    }))
    const right = [newOption(), newOption()].map((option) => ({
      ...option,
      side: 'right',
    }))
    return {
      ...previous,
      type,
      options: [...left, ...right],
      answer_key: {
        pairs: Object.fromEntries(
          left.map((option, index) => [option.id, right[index].id]),
        ),
      },
    }
  }
  const options = type.includes('choice')
    ? [
        newOption(),
        newOption(),
        ...(type === 'multiple_choice' ? [newOption()] : []),
      ]
    : []
  return {
    ...previous,
    type,
    options,
    answer_key: type.includes('choice')
      ? { option_ids: [] }
      : type === 'true_false'
        ? { value: true }
        : { accepted: [''], case_sensitive: false },
  }
}
export function normalizeAnswer(text, caseSensitive = false) {
  const result = text.normalize('NFC').trim().replace(/\s+/gu, ' ')
  return caseSensitive ? result : result.toLowerCase()
}
const block = z
  .object({
    kind: z.enum(['text', 'math', 'code']),
    text: z
      .string()
      .refine((value) => value.trim().length > 0, 'Nội dung không được trống.'),
    language: z
      .enum(['plaintext', 'javascript', 'java', 'python', 'sql', 'css', 'xml'])
      .optional(),
  })
  .strict()
const mediaBlock = z
  .object({
    kind: z.enum(['image', 'audio']),
    text: z.string().trim().min(1).max(300),
    asset_id: z.uuid(),
  })
  .strict()

export function blocksSchema(max, allowEmpty = false, allowMedia = false) {
  return z
    .array(allowMedia ? z.union([block, mediaBlock]) : block)
    .min(allowEmpty ? 0 : 1, 'Cần ít nhất một khối nội dung.')
    .max(30)
    .refine(
      (blocks) =>
        blocks.filter((item) => ['image', 'audio'].includes(item.kind))
          .length <= 4,
      'Tối đa 4 ảnh hoặc audio mỗi câu.',
    )
    .refine(
      (blocks) =>
        blocks.reduce((sum, item) => sum + item.text.length, 0) <= max,
      `Nội dung vượt ${max.toLocaleString('vi-VN')} ký tự.`,
    )
}
export const questionSchema = z
  .object({
    type: z.enum(Object.keys(questionTypes)),
    content: z.object({ blocks: blocksSchema(10000, false, true) }).strict(),
    options: z.array(
      z
        .object({
          id: z.uuid(),
          side: z.enum(['left', 'right']).optional(),
          text: z
            .string()
            .trim()
            .min(1, 'Phương án không được trống.')
            .max(500),
        })
        .strict(),
    ),
    answer_key: z.record(z.string(), z.unknown()),
    explanation: blocksSchema(3000, true),
    difficulty: z.enum(Object.keys(difficulties)),
    points: z.number().int().min(1).max(100),
    topic_id: z.uuid().nullable(),
    group_id: z.uuid().nullable(),
    tags: z.array(z.string().trim().min(1).max(50)).max(10),
  })
  .strict()
  .superRefine((value, ctx) => {
    function issue(message, path = ['answer_key']) {
      ctx.addIssue({ code: 'custom', message, path })
    }
    const key = value.answer_key
    if (value.type === 'ordering' || value.type === 'matching') {
      const ids = value.options.map((option) => option.id)
      const labels = value.options.map((option) => option.text)
      if (
        ids.length < 2 ||
        ids.length > 8 ||
        new Set(ids).size !== ids.length ||
        new Set(labels).size !== labels.length
      )
        issue('Nhập 2–8 mục với nội dung khác nhau.', ['options'])
      if (value.type === 'ordering') {
        if (
          value.options.some((option) => option.side) ||
          Object.keys(key).length !== 1 ||
          !Array.isArray(key.order_ids) ||
          key.order_ids.length !== ids.length ||
          new Set(key.order_ids).size !== ids.length ||
          key.order_ids.some((id) => !ids.includes(id))
        )
          issue('Thứ tự đáp án phải chứa đủ các mục.')
      } else {
        const left = value.options.filter((option) => option.side === 'left')
        const right = value.options.filter((option) => option.side === 'right')
        const pairs = key.pairs
        if (
          left.length < 2 ||
          left.length !== right.length ||
          left.length + right.length !== ids.length ||
          Object.keys(key).length !== 1 ||
          !pairs ||
          typeof pairs !== 'object' ||
          Array.isArray(pairs) ||
          Object.keys(pairs).length !== left.length ||
          new Set(Object.values(pairs)).size !== right.length ||
          left.some(
            (option) => !right.some((match) => match.id === pairs[option.id]),
          )
        )
          issue('Nhập từ 2 đến 4 cặp đầy đủ.')
      }
      return
    }
    if (value.options.some((option) => option.side))
      issue('Loại câu này không sử dụng cột ghép cặp.', ['options'])
    const allowed = value.type.includes('choice')
      ? ['option_ids']
      : value.type === 'true_false'
        ? ['value']
        : ['accepted', 'case_sensitive']
    if (Object.keys(key).some((name) => !allowed.includes(name)))
      issue('Khóa đáp án có trường không hợp lệ.')
    if (value.type.includes('choice')) {
      if (
        value.options.length < 2 ||
        value.options.length > (value.type === 'single_choice' ? 6 : 8)
      )
        issue('Số phương án chưa hợp lệ.', ['options'])
      if (
        new Set(value.options.map((option) => option.text.trim())).size !==
          value.options.length ||
        new Set(value.options.map((option) => option.id)).size !==
          value.options.length
      )
        issue('Phương án bị trùng.', ['options'])
      const selected = key.option_ids
      if (
        !Array.isArray(selected) ||
        new Set(selected).size !== selected.length ||
        selected.some((id) => !value.options.some((option) => option.id === id))
      )
        issue('Chọn đáp án hợp lệ.')
      else if (
        value.type === 'single_choice'
          ? selected.length !== 1
          : selected.length < 2 || selected.length >= value.options.length
      )
        issue(
          value.type === 'single_choice'
            ? 'Chọn đúng một đáp án.'
            : 'Chọn ít nhất hai đáp án đúng và để lại ít nhất một đáp án sai.',
        )
    } else {
      if (value.options.length)
        issue('Loại câu này không sử dụng phương án.', ['options'])
      if (value.type === 'true_false') {
        if (typeof key.value !== 'boolean')
          issue('Đáp án phải là Đúng hoặc Sai.')
      } else if (
        typeof key.case_sensitive !== 'boolean' ||
        !Array.isArray(key.accepted) ||
        key.accepted.length < 1 ||
        key.accepted.length > 10 ||
        key.accepted.some(
          (answer) =>
            typeof answer !== 'string' ||
            answer.trim().length < 1 ||
            answer.length > 200,
        )
      )
        issue('Nhập 1–10 đáp án, tối đa 200 ký tự mỗi đáp án.')
      else if (
        new Set(
          key.accepted.map((answer) =>
            normalizeAnswer(answer, key.case_sensitive),
          ),
        ).size !== key.accepted.length
      )
        issue('Đáp án chấp nhận bị trùng sau chuẩn hóa.')
    }
  })
export function defaultConfig(subjectId = '') {
  return {
    title: '',
    description: '',
    subject_id: subjectId,
    difficulty: 'easy',
    mode: 'practice',
    visibility: 'private',
    duration_seconds: null,
    max_attempts: 1,
    opens_at: null,
    closes_at: null,
    review_policy: 'immediate',
    shuffle_questions: true,
    shuffle_options: true,
    passing_score: 5,
    leaderboard_enabled: false,
    allow_report: true,
  }
}
export const configSchema = z
  .object({
    title: z.string().trim().min(2, 'Tên đề cần ít nhất 2 ký tự.').max(150),
    description: z.string().max(2000),
    subject_id: z.uuid('Chọn môn học.'),
    difficulty: z.enum(Object.keys(difficulties)),
    mode: z.enum(['practice', 'exam']),
    visibility: z.enum(['private', 'unlisted', 'public']),
    duration_seconds: z.number().int().min(60).max(10800).nullable(),
    max_attempts: z.number().int().min(1).max(20).nullable(),
    random_question_count: z
      .number()
      .int()
      .min(1)
      .max(100)
      .nullable()
      .optional(),
    opens_at: z.iso.datetime({ offset: true }).nullable(),
    closes_at: z.iso.datetime({ offset: true }).nullable(),
    review_policy: z.enum(['immediate', 'after_close', 'score_only']),
    shuffle_questions: z.boolean(),
    shuffle_options: z.boolean(),
    passing_score: z.number().min(0).max(10),
    leaderboard_enabled: z.boolean(),
    allow_report: z.boolean(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const issue = (message, path) =>
      ctx.addIssue({ code: 'custom', message, path: [path] })
    if (value.mode === 'exam' && !value.duration_seconds)
      issue('Đề thi cần thời lượng 60–10.800 giây.', 'duration_seconds')
    if (
      value.opens_at &&
      value.closes_at &&
      new Date(value.opens_at) >= new Date(value.closes_at)
    )
      issue('Thời gian đóng phải sau thời gian mở.', 'closes_at')
    if (value.review_policy === 'after_close' && !value.closes_at)
      issue('Cần thời gian đóng để công bố lời giải.', 'closes_at')
    if (value.mode === 'exam' && value.leaderboard_enabled && !value.closes_at)
      issue('Đề thi có bảng xếp hạng cần thời gian đóng.', 'closes_at')
  })
export function moveQuestionBlock(items, index, direction) {
  const blocks = []
  for (const item of items) {
    const previous = blocks.at(-1)
    if (item.group_id && previous?.[0].group_id === item.group_id)
      previous.push(item)
    else blocks.push([item])
  }
  const blockIndex = blocks.findIndex((block) =>
    block.some((item) => item.id === items[index].id),
  )
  const target = blockIndex + direction
  if (target < 0 || target >= blocks.length) return items
  ;[blocks[blockIndex], blocks[target]] = [blocks[target], blocks[blockIndex]]
  return blocks.flat()
}

export function dropQuestionBlock(items, sourceId, targetId, after = false) {
  const blocks = []
  for (const item of items) {
    const previous = blocks.at(-1)
    if (item.group_id && previous?.[0].group_id === item.group_id)
      previous.push(item)
    else blocks.push([item])
  }
  const source = blocks.findIndex((block) =>
    block.some((item) => item.id === sourceId),
  )
  const target = blocks.findIndex((block) =>
    block.some((item) => item.id === targetId),
  )
  if (source < 0 || target < 0 || source === target) return items
  const [moved] = blocks.splice(source, 1)
  const insertion =
    blocks.findIndex((block) => block.some((item) => item.id === targetId)) +
    (after ? 1 : 0)
  blocks.splice(insertion, 0, moved)
  return blocks.flat()
}
