import {
  createExamStore,
  remainingSeconds,
  serverResponses,
  sameChange,
  safePendingRecord,
} from './examStore'
import { examPending, pendingEpoch } from '../../lib/examPending'
import { errorMessage } from '../../lib/errors'

function wireChange(entry) {
  return {
    attempt_item_id: entry.attempt_item_id,
    response: entry.response,
    flagged: entry.flagged,
  }
}

// Serializes all mutations in this tab. SQL revision/row locks arbitrate other tabs/devices.
export class ExamController {
  constructor({
    userId,
    attemptId,
    transport,
    storage = examPending,
    now = () => performance.now(),
    isOnline = () => navigator.onLine,
  }) {
    this.userId = userId
    this.attemptId = attemptId
    this.transport = transport
    this.storage = storage
    this.now = now
    this.isOnline = isOnline
    this.store = createExamStore()
    this.writer = crypto.randomUUID()
    this.epoch = pendingEpoch(userId)
    this.pending = new Map()
    this.sequence = 0
    this.chain = Promise.resolve()
    this.persistence = Promise.resolve()
    this.active = true
    this.expiredLocally = false
    this.timer = null
  }
  get state() {
    return this.store.getState()
  }
  valid() {
    return this.active && this.epoch === pendingEpoch(this.userId)
  }
  set(patch) {
    if (this.valid()) this.store.setState(patch)
  }
  serialize(task) {
    const next = this.chain
      .catch(() => {})
      .then(() => (this.valid() ? task() : undefined))
    this.chain = next
    return next
  }
  anchor(payload) {
    return { serverMs: Date.parse(payload.server_now), monotonicMs: this.now() }
  }
  snapshot() {
    return [...this.pending.values()].map((entry) => ({
      ...entry.change,
      sequence: entry.sequence,
    }))
  }
  persist() {
    const record = {
      key: [this.userId, this.attemptId, this.writer],
      userId: this.userId,
      attemptId: this.attemptId,
      writer: this.writer,
      revision: this.state.revision,
      changes: this.snapshot().map(wireChange),
      stamp: crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
    }
    this.persistence = this.persistence
      .catch(() => {})
      .then(() =>
        this.epoch === pendingEpoch(this.userId)
          ? this.storage.put(record, this.epoch)
          : undefined,
      )
      .catch(() => {
        this.set({
          storageError:
            'Không lưu được bản nháp trên thiết bị. Giữ trang mở và kết nối mạng để đồng bộ.',
        })
      })
    return this.persistence
  }
  async finish(summary) {
    this.pending.clear()
    clearTimeout(this.timer)
    this.expiredLocally = true
    await this.persistence.catch(() => {})
    if (!this.valid()) return
    try {
      await this.storage.clearAttempt(this.userId, this.attemptId)
    } catch {
      this.set({ storageError: 'Chưa dọn được bản nháp trên thiết bị.' })
    }
    this.set({
      ended: true,
      result: summary,
      sync: 'finalized',
      revision: summary.revision,
      loading: false,
      recovery: [],
      needsResolution: false,
      error: null,
    })
  }
  async start() {
    this.active = true
    return this.serialize(() => this.loadLocked())
  }
  async loadLocked() {
    if (this.state.payload && !this.state.loading) return
    this.set({ loading: true, error: null })
    try {
      const payload = await this.transport('get_attempt', {
        p_attempt_id: this.attemptId,
      })
      if (!this.valid()) return
      if (payload.status !== 'in_progress') {
        await this.finish(payload)
        return
      }
      const responses = serverResponses(payload),
        anchor = this.anchor(payload)
      let records = []
      try {
        records = await this.storage.load(this.userId, this.attemptId)
      } catch {
        this.set({
          storageError:
            'Không đọc được bản nháp trên thiết bị. Dữ liệu server vẫn được sử dụng.',
        })
      }
      if (!this.valid()) return
      const rawRecords = records
      records = records
        .map((record) => safePendingRecord(record, payload))
        .filter(Boolean)
      if (
        rawRecords.length !== records.length ||
        records.some(
          (record, index) =>
            record.changes.length !== rawRecords[index]?.changes?.length,
        )
      )
        this.set({ storageError: 'Một phần bản nháp không hợp lệ đã bị bỏ.' })
      const candidates = records.filter((record) =>
        record.changes?.some(
          (change) => !sameChange(change, responses[change.attempt_item_id]),
        ),
      )
      const accepted = records.filter((record) => !candidates.includes(record))
      if (accepted.length)
        await this.storage.removeRecords(accepted).catch(() => {})
      this.set({
        payload,
        responses,
        revision: payload.revision,
        anchor,
        loading: false,
        recovery: candidates,
        sync: candidates.length ? 'recovery' : 'saved',
        error: null,
        online: this.isOnline(),
      })
    } catch (error) {
      this.set({ loading: false, sync: 'error', error: errorMessage(error) })
    }
  }
  edit(itemId, response, flagged) {
    if (
      !this.valid() ||
      !this.state.payload ||
      this.state.ended ||
      this.state.submitting ||
      this.state.needsResolution ||
      this.expiredLocally ||
      ['conflict', 'recovery'].includes(this.state.sync) ||
      this.state.recovery.length > 0 ||
      remainingSeconds(
        this.state.payload.deadline_at,
        this.state.anchor,
        this.now(),
      ) === 0
    )
      return
    if (!this.state.payload.items.some((item) => item.id === itemId)) return
    const change = {
      attempt_item_id: itemId,
      response,
      flagged: Boolean(flagged),
    }
    this.pending.set(itemId, { change, sequence: ++this.sequence })
    this.set({
      responses: {
        ...this.state.responses,
        [itemId]: { response, flagged: Boolean(flagged) },
      },
      sync: this.isOnline() ? 'pending' : 'offline',
      error: null,
    })
    void this.persist()
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      void this.flush()
    }, 1000)
  }
  navigate(index) {
    this.set({ currentIndex: index })
    void this.flush()
  }
  async resolve(mode, writer) {
    return this.serialize(async () => {
      try {
        const payload = await this.transport('get_attempt', {
          p_attempt_id: this.attemptId,
        })
        if (!this.valid()) return
        if (payload.status !== 'in_progress') {
          await this.finish(payload)
          return
        }
        const records = this.state.recovery,
          copy =
            records.find((record) => record.writer === writer) || records[0]
        if (mode === 'keep' && copy) {
          for (const change of copy.changes)
            this.pending.set(change.attempt_item_id, {
              change,
              sequence: ++this.sequence,
            })
        }
        if (mode === 'discard') this.pending.clear()
        const responses = serverResponses(payload)
        for (const { change } of this.pending.values())
          responses[change.attempt_item_id] = {
            response: change.response,
            flagged: change.flagged,
          }
        this.set({
          payload,
          responses,
          revision: payload.revision,
          anchor: this.anchor(payload),
          recovery: [],
          needsResolution: false,
          sync: this.pending.size ? 'pending' : 'saved',
          error: null,
        })
        await this.persist()
        // Delete only the exact loaded records; another tab's newer write survives.
        await this.storage.removeRecords(records).catch(() => {})
        if (mode === 'keep') await this.flushLocked()
      } catch (error) {
        this.set({ error: errorMessage(error), sync: 'error' })
      }
    })
  }
  async reconcile(
    sent = [],
    baseRevision = this.state.revision,
    forceConflict = false,
  ) {
    const payload = await this.transport('get_attempt', {
      p_attempt_id: this.attemptId,
    })
    if (!this.valid()) return
    if (payload.status !== 'in_progress') {
      await this.finish(payload)
      return
    }
    const remote = serverResponses(payload)
    const ownCommit =
      sent.length > 0 &&
      payload.revision === baseRevision + 1 &&
      sent.every((change) => sameChange(change, remote[change.attempt_item_id]))
    for (const [id, entry] of this.pending)
      if (sameChange(entry.change, remote[id])) this.pending.delete(id)
    const conflict =
      this.pending.size > 0 &&
      (this.state.needsResolution ||
        forceConflict ||
        (payload.revision !== baseRevision && !ownCommit))
    const responses = { ...remote }
    for (const { change } of this.pending.values())
      responses[change.attempt_item_id] = {
        response: change.response,
        flagged: change.flagged,
      }
    this.set({
      payload,
      revision: payload.revision,
      anchor: this.anchor(payload),
      responses,
      needsResolution: conflict,
      sync: conflict ? 'conflict' : this.pending.size ? 'pending' : 'saved',
      error: conflict
        ? 'Bài đã thay đổi ở tab hoặc thiết bị khác. Chọn bản đã lưu hoặc xác nhận giữ thay đổi trên máy.'
        : null,
    })
    await this.persist()
  }
  async flushLocked() {
    if (
      !this.valid() ||
      this.state.ended ||
      this.expiredLocally ||
      this.state.needsResolution ||
      ['conflict', 'recovery'].includes(this.state.sync) ||
      !this.pending.size
    )
      return
    if (!this.isOnline()) {
      this.set({ sync: 'offline', online: false })
      return
    }
    if (
      remainingSeconds(
        this.state.payload.deadline_at,
        this.state.anchor,
        this.now(),
      ) === 0
    ) {
      this.expire()
      return
    }
    const batch = this.snapshot(),
      base = this.state.revision
    this.set({ sync: 'saving', error: null })
    try {
      const result = await this.transport('save_attempt_answers', {
        p_attempt_id: this.attemptId,
        p_expected_revision: base,
        p_changes: batch.map(wireChange),
      })
      if (!this.valid()) return
      if (result.status !== 'in_progress') {
        await this.finish(result)
        return
      }
      if (result.ok === false) throw new Error(result.error)
      for (const change of batch)
        if (
          this.pending.get(change.attempt_item_id)?.sequence === change.sequence
        )
          this.pending.delete(change.attempt_item_id)
      // Keep the server baseline distinct from edits made during the request.
      const baseline = serverResponses(this.state.payload)
      for (const change of batch)
        baseline[change.attempt_item_id] = wireChange(change)
      const payload = {
        ...this.state.payload,
        revision: result.revision,
        items: this.state.payload.items.map((item) => ({
          ...item,
          ...baseline[item.id],
        })),
      }
      this.set({
        payload,
        revision: result.revision,
        anchor: this.anchor(result),
        sync: this.pending.size ? 'pending' : 'saved',
        online: true,
      })
      await this.persist()
    } catch (error) {
      if (!this.valid()) return
      if (!this.isOnline()) {
        this.set({ sync: 'offline', online: false })
        return
      }
      try {
        await this.reconcile(batch, base, error.message === 'REVISION_CONFLICT')
        if (this.pending.size && this.state.sync === 'pending')
          this.set({
            sync: 'error',
            error: 'Chưa đồng bộ xong. Chọn Đồng bộ ngay để thử lại.',
          })
      } catch {
        this.set({ sync: 'error', error: errorMessage(error) })
      }
    }
  }
  flush() {
    return this.serialize(() => this.flushLocked())
  }
  reconnect() {
    return this.serialize(async () => {
      this.set({ online: this.isOnline() })
      if (!this.isOnline()) {
        this.set({ sync: 'offline' })
        return
      }
      if (!this.state.payload) {
        await this.loadLocked()
        return
      }
      if (this.state.recovery.length) return
      try {
        await this.reconcile()
        if (this.expiredLocally && !this.state.ended) void this.submit()
        else await this.flushLocked()
      } catch (error) {
        this.set({ sync: 'error', error: errorMessage(error) })
      }
    })
  }
  submit() {
    return this.serialize(async () => {
      if (
        this.state.ended ||
        this.state.recovery.length ||
        this.state.needsResolution ||
        ['conflict', 'recovery'].includes(this.state.sync)
      )
        return
      if (!this.isOnline()) {
        this.set({
          sync: 'offline',
          online: false,
          error:
            'Cần kết nối mạng để nộp bài. Đáp án trên máy chưa chắc đã được server nhận.',
        })
        return
      }
      const batch = this.expiredLocally ? [] : this.snapshot(),
        base = this.state.revision
      this.set({ sync: 'saving', error: null, submitting: true })
      await this.persistence.catch(() => {})
      try {
        const result = await this.transport('submit_attempt', {
          p_attempt_id: this.attemptId,
          p_expected_revision: base,
          p_final_changes: batch.map(wireChange),
        })
        if (!this.valid()) return
        if (result.status === 'in_progress') throw new Error('SUBMIT_FAILED')
        await this.finish(result)
      } catch (error) {
        if (this.valid()) {
          try {
            await this.reconcile(
              [],
              base,
              error.message === 'REVISION_CONFLICT',
            )
            if (!this.state.ended && this.state.sync !== 'conflict')
              this.set({
                sync: 'error',
                error:
                  'Chưa xác nhận được việc nộp bài. Hãy kiểm tra kết nối và thử nộp lại.',
              })
          } catch {
            this.set({ sync: 'error', error: errorMessage(error) })
          }
        }
      } finally {
        this.set({ submitting: false })
      }
    })
  }
  expire() {
    if (this.expiredLocally || this.state.ended) return
    this.expiredLocally = true
    clearTimeout(this.timer)
    const discarded = this.pending.size
    this.pending.clear()
    this.set({
      discarded:
        discarded +
        new Set(
          this.state.recovery.flatMap((record) =>
            record.changes.map((change) => change.attempt_item_id),
          ),
        ).size,
      recovery: [],
      needsResolution: false,
      responses: serverResponses(this.state.payload),
      sync: this.isOnline() ? 'saving' : 'expired-offline',
      error: null,
    })
    void this.persist()
    if (this.isOnline()) void this.submit()
  }
  stop() {
    this.active = false
    clearTimeout(this.timer)
  }
}
