// Only unsynced responses/flags live here. Never persist questions, keys or tokens.
const epochs = new Map()
let databasePromise
export const pendingEpoch = (userId) => epochs.get(userId) || 0
export function invalidateExamUser(userId) {
  epochs.set(userId, pendingEpoch(userId) + 1)
}
function database() {
  if (!databasePromise)
    databasePromise = new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) {
        reject(new Error('STORAGE_UNAVAILABLE'))
        return
      }
      const request = indexedDB.open('quizhub-pending', 1)
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore('pending', {
          keyPath: 'key',
        })
        store.createIndex('user', 'userId')
        store.createIndex('attempt', ['userId', 'attemptId'])
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    }).catch((error) => {
      databasePromise = undefined
      throw error
    })
  return databasePromise
}
async function transaction(mode, work) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('pending', mode),
      store = tx.objectStore('pending')
    let value
    tx.oncomplete = () => resolve(value)
    tx.onerror = () => reject(tx.error || new Error('STORAGE_UNAVAILABLE'))
    tx.onabort = () => reject(tx.error || new Error('STORAGE_UNAVAILABLE'))
    work(store, (result) => {
      value = result
    })
  })
}
export const examPending = {
  load: (userId, attemptId) =>
    transaction('readonly', (store, set) => {
      const request = store.index('attempt').getAll([userId, attemptId])
      request.onsuccess = () => set(request.result)
    }),
  put: async (record, epoch) => {
    if (pendingEpoch(record.userId) !== epoch) return
    await transaction('readwrite', (store) => {
      if (pendingEpoch(record.userId) !== epoch) return
      if (record.changes.length) store.put(record)
      else store.delete(record.key)
    })
  },
  removeRecords: (records) =>
    transaction('readwrite', (store) => {
      for (const record of records) {
        const request = store.get(record.key)
        request.onsuccess = () => {
          if (request.result?.stamp === record.stamp) store.delete(record.key)
        }
      }
    }),
  clearAttempt: (userId, attemptId) =>
    transaction('readwrite', (store) => {
      const request = store
        .index('attempt')
        .openCursor(IDBKeyRange.only([userId, attemptId]))
      request.onsuccess = () => {
        const cursor = request.result
        if (cursor) {
          cursor.delete()
          cursor.continue()
        }
      }
    }),
}
export async function clearExamUser(userId) {
  invalidateExamUser(userId)
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith(`quizhub-start:${userId}:`))
        sessionStorage.removeItem(key)
  } catch {
    /* Session storage is optional. */
  }
  await transaction('readwrite', (store) => {
    const request = store.index('user').openCursor(IDBKeyRange.only(userId))
    request.onsuccess = () => {
      const cursor = request.result
      if (cursor) {
        cursor.delete()
        cursor.continue()
      }
    }
  })
}

export function clearOtherExamUsers(userId) {
  return transaction('readwrite', (store) => {
    const request = store.openCursor()
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      if (cursor.value.userId !== userId) cursor.delete()
      cursor.continue()
    }
  })
}
