import { createStore } from 'zustand/vanilla'
export function createExamStore() {
  return createStore(() => ({
    payload: null,
    submitting: false,
    loading: true,
    needsResolution: false,
    error: null,
    storageError: null,
    sync: 'loading',
    responses: {},
    revision: 1,
    currentIndex: 0,
    recovery: [],
    discarded: 0,
    ended: false,
    result: null,
    anchor: null,
    online: typeof navigator === 'undefined' || navigator.onLine,
  }))
}
export function remainingSeconds(
  deadline,
  anchor,
  monotonicNow = performance.now(),
) {
  if (!deadline || !anchor) return null
  return Math.max(
    0,
    Math.ceil(
      (Date.parse(deadline) -
        anchor.serverMs -
        (monotonicNow - anchor.monotonicMs)) /
        1000,
    ),
  )
}
export function serverResponses(payload) {
  return Object.fromEntries(
    (payload.items || []).map((item) => [
      item.id,
      { response: item.response ?? null, flagged: Boolean(item.flagged) },
    ]),
  )
}
export function sameChange(change, server) {
  if (!server || Boolean(change.flagged) !== Boolean(server.flagged))
    return false
  const left = change.response ?? null,
    right = server.response ?? null
  if (Array.isArray(left?.option_ids) && Array.isArray(right?.option_ids))
    return (
      [...left.option_ids].sort().join(',') ===
      [...right.option_ids].sort().join(',')
    )
  if (left?.pairs && right?.pairs)
    return (
      Object.keys(left.pairs).length === Object.keys(right.pairs).length &&
      Object.entries(left.pairs).every(
        ([id, match]) => right.pairs[id] === match,
      )
    )
  return JSON.stringify(left) === JSON.stringify(right)
}

export function safePendingRecord(record, payload) {
  if (
    !record ||
    typeof record.writer !== 'string' ||
    !Array.isArray(record.changes) ||
    !Array.isArray(record.key)
  )
    return null
  const changes = record.changes.filter((change) => {
    const item = payload.items.find(
      (item) => item.id === change?.attempt_item_id,
    )
    if (
      !item ||
      typeof change.flagged !== 'boolean' ||
      !Object.hasOwn(change, 'response')
    )
      return false
    const response = change.response
    if (response === null) return true
    if (!response || typeof response !== 'object' || Array.isArray(response))
      return false
    if (item.type.includes('choice'))
      return (
        Object.keys(response).length === 1 &&
        Array.isArray(response.option_ids) &&
        response.option_ids.length > 0 &&
        (item.type !== 'single_choice' || response.option_ids.length === 1) &&
        new Set(response.option_ids).size === response.option_ids.length &&
        response.option_ids.every((id) =>
          item.options.some((option) => option.id === id),
        )
      )
    if (item.type === 'ordering')
      return (
        Object.keys(response).length === 1 &&
        Array.isArray(response.order_ids) &&
        response.order_ids.length === item.options.length &&
        new Set(response.order_ids).size === item.options.length &&
        response.order_ids.every((id) =>
          item.options.some((option) => option.id === id),
        )
      )
    if (item.type === 'matching') {
      if (
        Object.keys(response).length !== 1 ||
        !response.pairs ||
        typeof response.pairs !== 'object' ||
        Array.isArray(response.pairs)
      )
        return false
      const pairs = Object.entries(response.pairs)
      return (
        pairs.length > 0 &&
        new Set(Object.values(response.pairs)).size === pairs.length &&
        pairs.every(
          ([left, right]) =>
            item.options.some(
              (option) => option.id === left && option.side === 'left',
            ) &&
            item.options.some(
              (option) => option.id === right && option.side === 'right',
            ),
        )
      )
    }
    if (item.type === 'true_false')
      return (
        Object.keys(response).length === 1 &&
        typeof response.value === 'boolean'
      )
    return (
      Object.keys(response).length === 1 &&
      typeof response.text === 'string' &&
      response.text.length <= 200 &&
      response.text.trim().length > 0
    )
  })
  return { ...record, changes }
}
