import { questionSchema } from '../creator/schemas'
export function splitAccepted(text) {
  const result = []
  let part = ''
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\' && ['|', '\\'].includes(text[i + 1])) part += text[++i]
    else if (text[i] === '|') {
      result.push(part.trim())
      part = ''
    } else part += text[i]
  }
  result.push(part.trim())
  return result
}
export function compileRow(row, topics) {
  const r = row.raw,
    errors = [...row.parseErrors]
  const type = r.type.trim(),
    topic = r.topic_slug.trim()
  const topicId = topic ? topics.find((t) => t.slug === topic)?.id : null
  if (topic && !topicId)
    errors.push('topic_slug: không thuộc môn/chủ đề đang hoạt động.')
  const cells = 'abcdefgh'.split('').map((c) => r[`option_${c}`].trim())
  const end = cells.findLastIndex(Boolean)
  if (cells.slice(0, end + 1).some((v) => !v))
    errors.push('Không để trống giữa các phương án.')
  const options = cells
    .slice(0, end + 1)
    .map((text) => ({ id: crypto.randomUUID(), text }))
  const correct = r.correct_answer.trim()
  let answer_key
  if (type.includes('choice')) {
    const letters = correct
      .toUpperCase()
      .split(',')
      .map((v) => v.trim())
    if (
      letters.some((v) => !/^[A-H]$/.test(v) || !options[v.charCodeAt(0) - 65])
    )
      errors.push('correct_answer: phương án không hợp lệ.')
    answer_key = {
      option_ids: letters
        .map((v) => options[v.charCodeAt(0) - 65]?.id)
        .filter(Boolean),
    }
  } else if (type === 'true_false') {
    if (!/^(true|false)$/i.test(correct))
      errors.push('correct_answer: cần TRUE hoặc FALSE.')
    answer_key = { value: correct.toUpperCase() === 'TRUE' }
  } else {
    if (
      r.case_sensitive.trim() &&
      !/^(true|false)$/i.test(r.case_sensitive.trim())
    )
      errors.push('case_sensitive: cần TRUE/FALSE.')
    answer_key = {
      accepted: splitAccepted(correct),
      case_sensitive: r.case_sensitive.trim().toUpperCase() === 'TRUE',
    }
  }
  const payload = {
    type,
    topic_id: topicId || null,
    difficulty: r.difficulty.trim(),
    points: Number(r.points),
    content: { blocks: [{ kind: 'text', text: r.question }] },
    options,
    answer_key,
    explanation: r.explanation.trim()
      ? [{ kind: 'text', text: r.explanation }]
      : [],
    group_id: null,
    tags: [],
  }
  const parsed = questionSchema.safeParse(payload)
  if (!parsed.success)
    errors.push(
      ...parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`),
    )
  return { ...row, errors, payload: errors.length ? null : payload }
}
export function makeBatches(rows) {
  const batches = []
  for (let i = 0; i < rows.length; i += 50)
    batches.push({
      id: crypto.randomUUID(),
      rows: rows.slice(i, i + 50).map((row) => row.payload),
      done: false,
    })
  return batches
}
