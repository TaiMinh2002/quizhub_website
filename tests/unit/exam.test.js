import 'fake-indexeddb/auto'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { ExamController } from '../../src/features/exam/ExamController'
import {
  remainingSeconds,
  safePendingRecord,
} from '../../src/features/exam/examStore'
import {
  examPending,
  clearExamUser,
  pendingEpoch,
} from '../../src/lib/examPending'
const controllers = []
afterEach(() => {
  for (const controller of controllers) controller.stop()
  controllers.length = 0
  vi.useRealTimers()
})
function fixture() {
  let online = true,
    clock = 0
  const userId = crypto.randomUUID(),
    attemptId = crypto.randomUUID(),
    itemId = crypto.randomUUID()
  const remote = {
    attempt_id: attemptId,
    quiz_id: 'quiz',
    status: 'in_progress',
    title: 'Test exam',
    version_no: 1,
    revision: 1,
    server_now: '2026-12-11T00:00:00Z',
    deadline_at: '2026-12-11T00:10:00Z',
    groups: [],
    items: [
      {
        id: itemId,
        type: 'fill_blank',
        content: { blocks: [{ kind: 'text', text: 'Question' }] },
        options: [],
        points: 1,
        response: null,
        flagged: false,
      },
    ],
  }
  const records = new Map()
  const storage = {
    load: vi.fn(async () =>
      [...records.values()].map((record) => structuredClone(record)),
    ),
    put: vi.fn(async (record) => {
      const key = JSON.stringify(record.key)
      if (record.changes.length) records.set(key, structuredClone(record))
      else records.delete(key)
    }),
    removeRecords: vi.fn(async (loaded) => {
      for (const record of loaded) {
        const key = JSON.stringify(record.key)
        if (records.get(key)?.stamp === record.stamp) records.delete(key)
      }
    }),
    clearAttempt: vi.fn(async () => records.clear()),
  }
  const transport = vi.fn(async (name, params) => {
    if (name === 'get_attempt') return structuredClone(remote)
    if (name === 'save_attempt_answers') {
      if (params.p_expected_revision !== remote.revision)
        throw new Error('REVISION_CONFLICT')
      for (const change of params.p_changes)
        Object.assign(
          remote.items.find((item) => item.id === change.attempt_item_id),
          { response: change.response, flagged: change.flagged },
        )
      remote.revision++
      return {
        ok: true,
        status: 'in_progress',
        revision: remote.revision,
        server_now: remote.server_now,
      }
    }
    if (name === 'submit_attempt') {
      remote.status = 'submitted'
      remote.revision++
      return { ...remote, score_10: 7 }
    }
    throw new Error('Unexpected RPC')
  })
  function create() {
    const controller = new ExamController({
      userId,
      attemptId,
      transport,
      storage,
      now: () => clock,
      isOnline: () => online,
    })
    controllers.push(controller)
    return controller
  }
  return {
    create,
    transport,
    storage,
    remote,
    records,
    userId,
    attemptId,
    itemId,
    online: (value) => {
      online = value
    },
    advance: (value) => {
      clock += value
    },
  }
}
describe('exam mutation queue and recovery', () => {
  it('keeps newer typing while a save is in flight and serializes the following save', async () => {
    const f = fixture(),
      c = f.create()
    await c.start()
    let complete
    f.transport.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = resolve
        }),
    )
    c.edit(f.itemId, { text: 'first' }, false)
    const saving = c.flush()
    await Promise.resolve()
    await Promise.resolve()
    c.edit(f.itemId, { text: 'newer' }, true)
    complete({
      ok: true,
      status: 'in_progress',
      revision: 2,
      server_now: f.remote.server_now,
    })
    await saving
    expect(c.pending.size).toBe(1)
    expect(c.state.responses[f.itemId]).toEqual({
      response: { text: 'newer' },
      flagged: true,
    })
    f.remote.revision = 2
    await c.flush()
    expect(
      f.transport.mock.calls
        .filter(([name]) => name === 'save_attempt_answers')
        .at(-1)[1],
    ).toMatchObject({
      p_expected_revision: 2,
      p_changes: [
        {
          attempt_item_id: f.itemId,
          response: { text: 'newer' },
          flagged: true,
        },
      ],
    })
    expect(c.state.sync).toBe('saved')
    expect(c.pending.size).toBe(0)
  })
  it('handles a lost response by fetching committed answers before retrying', async () => {
    const f = fixture(),
      c = f.create()
    await c.start()
    const normal = f.transport.getMockImplementation()
    f.transport.mockImplementation(async (name, params) => {
      const result = await normal(name, params)
      if (name === 'save_attempt_answers')
        throw new Error('Network response lost')
      return result
    })
    c.edit(f.itemId, { text: 'committed' }, false)
    await c.flush()
    expect(c.state.sync).toBe('saved')
    expect(c.pending.size).toBe(0)
    expect(c.state.revision).toBe(2)
    expect(
      f.transport.mock.calls.filter(
        ([name]) => name === 'save_attempt_answers',
      ),
    ).toHaveLength(1)
  })
  it('does not overwrite another tab until the user explicitly keeps local changes', async () => {
    const f = fixture(),
      c = f.create()
    await c.start()
    c.edit(f.itemId, { text: 'local' }, false)
    f.remote.revision = 2
    f.remote.items[0].response = { text: 'other tab' }
    await c.flush()
    expect(c.state.sync).toBe('conflict')
    expect(f.remote.items[0].response.text).toBe('other tab')
    c.edit(f.itemId, { text: 'blocked' }, false)
    expect(c.state.responses[f.itemId].response.text).toBe('local')
    f.online(false)
    c.set({ sync: 'offline' })
    c.edit(f.itemId, { text: 'still blocked' }, false)
    f.online(true)
    await c.reconnect()
    expect(c.state.needsResolution).toBe(true)
    expect(c.state.sync).toBe('conflict')
    expect(f.remote.items[0].response.text).toBe('other tab')
    await c.resolve('keep')
    expect(c.state.sync).toBe('saved')
    expect(f.remote.items[0].response.text).toBe('local')
  })
  it('requires a recovery choice after reload, then resends at the fetched revision', async () => {
    const f = fixture(),
      first = f.create()
    await first.start()
    f.online(false)
    first.edit(f.itemId, { text: 'offline draft' }, true)
    await first.persistence
    first.stop()
    f.online(true)
    const restored = f.create()
    await restored.start()
    expect(restored.state.sync).toBe('recovery')
    expect(restored.state.responses[f.itemId].response).toBeNull()
    await restored.resolve('keep', restored.state.recovery[0].writer)
    expect(restored.state.sync).toBe('saved')
    expect(f.remote.items[0].response.text).toBe('offline draft')
  })
  it('discards pending on offline expiry and submits no late changes on reconnect', async () => {
    const f = fixture(),
      c = f.create()
    await c.start()
    f.online(false)
    c.edit(f.itemId, { text: 'late' }, false)
    await c.persistence
    f.advance(600001)
    c.expire()
    await c.persistence
    expect(c.state.discarded).toBe(1)
    expect(c.pending.size).toBe(0)
    expect(c.state.responses[f.itemId].response).toBeNull()
    f.online(true)
    await c.reconnect()
    await c.chain
    expect(
      f.transport.mock.calls.find(([name]) => name === 'submit_attempt')[1]
        .p_final_changes,
    ).toEqual([])
    expect(c.state.ended).toBe(true)
    expect(f.records.size).toBe(0)
  })
  it('clears only this identity and rejects late queued writes after logout', async () => {
    const f = fixture(),
      epoch = pendingEpoch(f.userId),
      record = {
        key: [f.userId, f.attemptId, 'writer'],
        userId: f.userId,
        attemptId: f.attemptId,
        writer: 'writer',
        revision: 1,
        stamp: 'one',
        changes: [
          {
            attempt_item_id: f.itemId,
            response: { text: 'private' },
            flagged: false,
          },
        ],
      }
    const other = {
      ...record,
      key: ['other', f.attemptId, 'writer'],
      userId: 'other',
    }
    await examPending.put(record, epoch)
    await examPending.put(other, pendingEpoch('other'))
    expect(await examPending.load(f.userId, f.attemptId)).toHaveLength(1)
    await clearExamUser(f.userId)
    await examPending.put({ ...record, stamp: 'late' }, epoch)
    expect(await examPending.load(f.userId, f.attemptId)).toEqual([])
    expect(await examPending.load('other', f.attemptId)).toHaveLength(1)
  })
  it('does not persist questions, solutions or tokens in IndexedDB records', async () => {
    const f = fixture(),
      c = f.create()
    await c.start()
    c.edit(f.itemId, { text: 'answer' }, false)
    await c.persistence
    const stored = JSON.stringify([...f.records.values()])
    for (const key of [
      'content',
      'answer_key',
      'explanation',
      'access_token',
      'options',
    ])
      expect(stored).not.toContain(`"${key}"`)
  })
  it('uses monotonic time after a server sample instead of the device wall clock', () => {
    const anchor = {
      serverMs: Date.parse('2026-12-11T00:00:00Z'),
      monotonicMs: 500,
    }
    vi.spyOn(Date, 'now').mockReturnValue(0)
    expect(remainingSeconds('2026-12-11T00:01:00Z', anchor, 30500)).toBe(30)
    expect(remainingSeconds(null, anchor, 30500)).toBeNull()
    vi.restoreAllMocks()
  })
  it('drops malformed stored answers before exposing recovery controls', () => {
    const f = fixture(),
      record = {
        key: ['u', 'a', 'w'],
        writer: 'w',
        changes: [
          {
            attempt_item_id: f.itemId,
            response: { text: { script: 'bad' } },
            flagged: false,
          },
          {
            attempt_item_id: 'other',
            response: { text: 'wrong attempt' },
            flagged: false,
          },
        ],
      }
    expect(safePendingRecord(record, f.remote).changes).toEqual([])
  })
})
