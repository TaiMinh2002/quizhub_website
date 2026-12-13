const key = (userId, quizId, assignmentId) =>
  `quizhub-start:${userId}:${assignmentId ? `assignment:${assignmentId}` : quizId}`
export function startRequestId(userId, quizId, assignmentId = null) {
  try {
    const stored = sessionStorage.getItem(key(userId, quizId, assignmentId))
    if (
      stored &&
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
        stored,
      )
    )
      return stored
  } catch {
    /* Session storage can be disabled. */
  }
  const id = crypto.randomUUID()
  try {
    sessionStorage.setItem(key(userId, quizId, assignmentId), id)
  } catch {
    /* Scope locks still prevent duplicate active attempts. */
  }
  return id
}
export function clearStartRequest(userId, quizId, assignmentId = null) {
  try {
    sessionStorage.removeItem(key(userId, quizId, assignmentId))
  } catch {
    /* No response data is persisted here. */
  }
}
