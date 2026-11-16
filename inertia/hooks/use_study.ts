import { recordActivity } from './use_activity'
import { studyChanges } from '../../shared/study_activity.js'
import { useSyncExternalStore } from 'react'
import {
  emptyStudy,
  parseStudyBackup,
  type StudyData,
  type ReadingVisit,
} from '../../shared/reader_study.js'

type Snapshot = { data: StudyData; ready: boolean; saving: boolean; error: string }
let snapshot: Snapshot = { data: emptyStudy(), ready: false, saving: false, error: '' }
const listeners = new Set<() => void>()
let databasePromise: Promise<IDBDatabase> | undefined
let queue = Promise.resolve()
let channel: BroadcastChannel | undefined
let pending = 0
let committed = snapshot.data
const optimistic: { update: (data: StudyData) => StudyData }[] = []
const preview = () => optimistic.reduce((data, operation) => operation.update(data), committed)
function publish(update: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...update }
  listeners.forEach((notify) => notify())
}
function db() {
  if (!databasePromise)
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('bible-study', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('workspace')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
      request.onblocked = () =>
        reject(new Error('Close other Bible tabs and reload to enable saving.'))
    })
  return databasePromise
}
async function load() {
  try {
    const database = await db()
    const data = await new Promise<StudyData>((resolve, reject) => {
      const request = database.transaction('workspace').objectStore('workspace').get('data')
      request.onsuccess = () => {
        try {
          resolve(request.result ? parseStudyBackup(request.result) : emptyStudy())
        } catch (error) {
          reject(error)
        }
      }
      request.onerror = () => reject(request.error)
    })
    committed = data
    publish({ data: preview(), ready: true, error: '' })
  } catch {
    publish({
      error:
        'Local study storage is unavailable or could not be read. Your existing data has not been replaced. Enable browser storage, then reload.',
    })
  }
}
let started = false
function subscribe(notify: () => void) {
  listeners.add(notify)
  if (!started) {
    started = true
    void load()
    window.addEventListener('beforeunload', (event) => {
      if (pending > 0) {
        event.preventDefault()
        event.returnValue = ''
      }
    })
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('bible-study')
      channel.onmessage = () => {
        void queue.then(load)
      }
    }
  }
  return () => {
    listeners.delete(notify)
  }
}
export function useStudy() {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot
  )
}

/** Serialized read-modify-write transactions also prevent independent tabs losing each other's edits. */
export function updateStudy(
  update: (data: StudyData) => StudyData,
  source: 'edit' | 'import' = 'edit'
): Promise<boolean> {
  if (!snapshot.ready) return Promise.resolve(false)
  const operation = { update }
  optimistic.push(operation)
  pending++
  publish({ saving: true, data: preview() })
  const result = queue.then(async () => {
    try {
      const database = await db()
      let before: StudyData = committed
      const data = await new Promise<StudyData>((resolve, reject) => {
        const tx = database.transaction('workspace', 'readwrite')
        let next: StudyData
        const request = tx.objectStore('workspace').get('data')
        request.onsuccess = () => {
          try {
            const stored = request.result as StudyData | undefined
            before = stored
              ? { ...stored, questions: stored.questions ?? [], notebook: stored.notebook ?? [] }
              : emptyStudy()
            next = update(before)
            tx.objectStore('workspace').put(next, 'data')
          } catch (error) {
            tx.abort()
            reject(error)
          }
        }
        tx.oncomplete = () => resolve(next)
        tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Storage transaction failed'))
      })
      committed = data
      optimistic.splice(optimistic.indexOf(operation), 1)
      publish({ data: preview(), error: '' })
      channel?.postMessage('updated')
      void recordActivity(
        source === 'import' ? { event: 'backupImports' } : studyChanges(before, data)
      )
      return true
    } catch {
      optimistic.splice(optimistic.indexOf(operation), 1)
      publish({
        data: preview(),
        error:
          'Changes could not be saved. Keep this tab open, free browser storage, and try again. Your last saved data is intact.',
      })
      return false
    } finally {
      pending--
      publish({ saving: pending > 0 })
    }
  })
  queue = result.then(() => {})
  return result
}

export function recordReading(
  visit: Omit<ReadingVisit, 'updatedAt' | 'completed'>,
  completed?: number[],
  unmark = false
) {
  return updateStudy((data) => {
    const existing = data.history.find(
      (h) =>
        h.book === visit.book && h.chapter === visit.chapter && h.translation === visit.translation
    )
    const entry: ReadingVisit = {
      ...visit,
      completed: unmark
        ? (existing?.completed ?? []).filter((v) => !completed?.includes(v))
        : [...new Set([...(existing?.completed ?? []), ...(completed ?? [])])],
      updatedAt: new Date().toISOString(),
    }
    return { ...data, history: [entry, ...data.history.filter((h) => h !== existing)] }
  })
}
