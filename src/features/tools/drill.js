import { normalizeAnswer } from '../creator/schemas'
// Local feedback for already released content. Never writes an official score/attempt.
export function drillCorrect(item, response) {
  if (!response) return false
  const key = item.answer_key
  if (item.type === 'ordering')
    return (
      key.order_ids.length === response.order_ids?.length &&
      key.order_ids.every((id, index) => response.order_ids[index] === id)
    )
  if (item.type === 'matching')
    return Object.entries(key.pairs).every(
      ([left, right]) => response.pairs?.[left] === right,
    )
  if (item.type.includes('choice'))
    return (
      Array.isArray(response.option_ids) &&
      response.option_ids.length === key.option_ids.length &&
      new Set(response.option_ids).size === response.option_ids.length &&
      response.option_ids.every((id) => key.option_ids.includes(id))
    )
  if (item.type === 'true_false') return response.value === key.value
  return key.accepted.some(
    (text) =>
      normalizeAnswer(text, key.case_sensitive) ===
      normalizeAnswer(response.text || '', key.case_sensitive),
  )
}
