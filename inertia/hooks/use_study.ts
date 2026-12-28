import type { LinkChain } from '../../shared/study_links.js'
import { workspaceKey } from '~/lib/workspace'
import type { ReaderChapter } from '~/components/study_reader'
import { recordActivity } from './use_activity'
import { studyChanges } from '../../shared/study_activity.js'
import { useSyncExternalStore } from 'react'
import {
  progressChanges,
  studyLimits,
  type NotebookNote,
  type Sermon,
  emptyStudy,
  parseStudyBackup,
  type StudyData,
  type ReadingVisit,
} from '../../shared/reader_study.js'

// Local HTTP previews expose getRandomValues but may not expose randomUUID.
export function newStudyId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
}

type Snapshot = {
  data: StudyData
  lastVisit?: ReadingVisit
  ready: boolean
  saving: boolean
  error: string
}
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
  if (update.data) snapshot.lastVisit = update.data.history.find((visit) => !visit.progressOnly)
  listeners.forEach((notify) => notify())
}
function db() {
  if (!databasePromise)
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(workspaceKey('bible-study'), 1)
      request.onupgradeneeded = () => request.result.createObjectStore('workspace')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
      request.onblocked = () =>
        reject(new Error('Close other Bible tabs and reload to enable saving.'))
    })
  return databasePromise
}
export type Collection = 'notebook' | 'sermons' | 'chains'
type RecordEdit = { collection: Collection; id: string }
type Overlay = { collection: Collection; value: NotebookNote | Sermon | LinkChain }
// All rows are in one transaction. The schema-1 base ('data') sorts before
// the individual 'edit:' records. A structural change folds them back in.
function hydrate(rows: unknown[]) {
  if (!rows.length) return emptyStudy()
  const data = parseStudyBackup(rows[0], Infinity)
  for (const collection of ['notebook', 'sermons', 'chains'] as const) {
    const edits = new Map(
      (rows.slice(1) as Overlay[])
        .filter((r) => r.collection === collection)
        .map((r) => [r.value.id, r.value])
    )
    if (edits.size)
      Object.assign(data, {
        [collection]: data[collection].map((item) => edits.get(item.id) ?? item),
      })
  }
  if (rows.length > 1) parseStudyBackup(data, Infinity, true)
  return data
}
// Session-only recovery copy for interrupted or failed writing saves.
// A later successful edit of the same record supersedes the older draft.
export const draftPrefix = () => workspaceKey('bible-pending:')
export function pendingDrafts() {
  try {
    return Object.keys(sessionStorage)
      .filter((key) => key.startsWith(draftPrefix()))
      .map((key) => ({ key, text: sessionStorage.getItem(key)! }))
  } catch {
    return []
  }
}
export async function rawStudy() {
  const database = await db()
  return new Promise<unknown>((resolve, reject) => {
    const request = database.transaction('workspace').objectStore('workspace').getAll()
    request.onsuccess = () =>
      resolve(request.result.length === 1 ? request.result[0] : request.result)
    request.onerror = () => reject(request.error)
  })
}
async function load() {
  try {
    const database = await db()
    const data = await new Promise<StudyData>((resolve, reject) => {
      const request = database.transaction('workspace').objectStore('workspace').getAll()
      request.onsuccess = () => {
        try {
          resolve(hydrate(request.result))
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
      channel = new BroadcastChannel(workspaceKey('bible-study'))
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

// Outside reading shows a single summary instead of one toast per chapter.
type ReadingListener = (before: ReadingVisit[], after: ReadingVisit[]) => void
const readingListeners = new Set<ReadingListener>()
export function onReadingChange(listener: ReadingListener) {
  readingListeners.add(listener)
  return () => {
    readingListeners.delete(listener)
  }
}

/** Serialized read-modify-write transactions also prevent independent tabs losing each other's edits. */
export function updateStudy(
  update: (data: StudyData) => StudyData,
  source: 'edit' | 'import' | 'outside' = 'edit',
  record?: RecordEdit
): Promise<boolean> {
  if (!snapshot.ready) return Promise.resolve(false)
  const operation = { update }
  optimistic.push(operation)
  pending++
  const optimisticData = preview()
  publish({ saving: true, data: optimisticData })
  const draftKey = record && draftPrefix() + record.collection + ':' + record.id
  let draft: string | undefined
  if (record && draftKey) {
    const value = optimisticData[record.collection].find((item) => item.id === record.id)
    if (value)
      try {
        draft = JSON.stringify({ collection: record.collection, value })
        sessionStorage.setItem(draftKey, draft)
      } catch {}
  }
  const result = queue.then(async () => {
    try {
      const database = await db()
      let before: StudyData = committed
      const data = await new Promise<StudyData>((resolve, reject) => {
        const tx = database.transaction('workspace', 'readwrite')
        let next: StudyData
        const store = tx.objectStore('workspace')
        const key = record && 'edit:' + record.collection + ':' + record.id
        const write = (current: StudyData, compact = false) => {
          try {
            before = current
            next = update(before)
            parseStudyBackup(next, Math.max(studyLimits.sets, before.sets.length), true)
            if (record && key) {
              const value = next[record.collection].find((item) => item.id === record.id)
              if (!value) throw new Error('Record deleted')
              // The first edit creates a note in the base record. Subsequent edits
              // can use overlays, which only apply to IDs already in the base.
              if (before[record.collection].some((item) => item.id === record.id)) {
                store.put({ collection: record.collection, value }, key)
                return
              }
            }
            if (compact) store.delete(IDBKeyRange.lowerBound('edit:'))
            store.put(next, 'data')
          } catch (error) {
            tx.abort()
            reject(error)
          }
        }
        function readAll() {
          const request = store.getAll()
          request.onsuccess = () => {
            try {
              write(hydrate(request.result), request.result.length > 1)
            } catch (error) {
              tx.abort()
              reject(error)
            }
          }
        }
        if (record && key) {
          const item = store.get(key)
          item.onsuccess = () => {
            const row = item.result as Overlay | undefined
            if (!row) return readAll()
            // A full transaction also removes every overlay. An existing
            // overlay is therefore current for this record in this transaction.
            write({
              ...committed,
              [record.collection]: committed[record.collection].map((n) =>
                n.id === record.id ? row.value : n
              ),
            })
          }
        } else readAll()
        tx.oncomplete = () => resolve(next)
        tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Storage transaction failed'))
      })
      if (draftKey && draft)
        try {
          if (sessionStorage.getItem(draftKey) === draft) sessionStorage.removeItem(draftKey)
        } catch {}
      committed = data
      optimistic.splice(optimistic.indexOf(operation), 1)
      publish({ data: preview(), error: '' })
      channel?.postMessage('updated')
      void recordActivity(
        source === 'import' ? { event: 'backupImports' } : studyChanges(before, data)
      )
      if (source === 'edit' && before.history !== data.history) {
        queueMicrotask(() =>
          readingListeners.forEach((notify) => notify(before.history, data.history))
        )
      }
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
  visit: Omit<ReadingVisit, 'updatedAt' | 'completed' | 'studyProgress' | 'progressOnly'>,
  {
    completed = [],
    unmark = false,
    chapterNumbers,
  }: {
    completed?: number[]
    unmark?: boolean
    chapterNumbers?: number[]
  } = {}
) {
  const now = new Date().toISOString()
  return updateStudy((data) => {
    const existing = data.history.find(
      (h) =>
        h.book === visit.book && h.chapter === visit.chapter && h.translation === visit.translation
    )
    // Include notes saved before study actions tracked progress. Do this once
    // per chapter so a later explicit “Mark passage unread” stays in effect.
    let previous = existing?.completed ?? []
    if (chapterNumbers && !existing?.studyProgress) {
      const ranges = [...data.annotations, ...data.questions.filter((q) => 'book' in q)].filter(
        (item) =>
          item.book === visit.book &&
          item.chapter === visit.chapter &&
          item.translation === visit.translation
      )
      previous = [
        ...previous,
        ...chapterNumbers.filter((n) => ranges.some(({ start, end }) => n >= start && n <= end)),
      ]
    }
    const entry: ReadingVisit = {
      ...visit,
      ...progressChanges(existing, completed, !unmark, now),
      studyProgress: existing?.studyProgress || !!chapterNumbers,
      completed: unmark
        ? previous.filter((v) => !completed.includes(v))
        : [...new Set([...previous, ...completed])],
      updatedAt: now,
    }
    return { ...data, history: [entry, ...data.history.filter((h) => h !== existing)] }
  })
}

// Study actions add progress without moving the reader's saved position or range.
export function withReadVerses(
  data: StudyData,
  { book, chapter, translation }: Pick<ReadingVisit, 'book' | 'chapter' | 'translation'>,
  numbers: number[],
  mode: 'add' | 'replace' = 'add'
): StudyData {
  const existing = data.history.find(
    (h) => h.book === book && h.chapter === chapter && h.translation === translation
  )
  if (!existing && !numbers.length) return data
  if (mode === 'add' && numbers.every((n) => existing?.completed.includes(n))) return data
  const entry = {
    book,
    chapter,
    translation,
    verse: numbers[0],
    ...existing,
    ...progressChanges(
      existing,
      numbers.length ? numbers : (existing?.completed ?? []),
      !!numbers.length,
      new Date().toISOString()
    ),
    // A whole-chapter decision supersedes progress inferred from older notes.
    ...(mode === 'replace'
      ? { studyProgress: true, progressOnly: existing?.progressOnly ?? !existing }
      : {}),
    completed:
      mode === 'replace' ? numbers : [...new Set([...(existing?.completed ?? []), ...numbers])],
    updatedAt: existing?.updatedAt ?? new Date().toISOString(),
  }
  if (existing) return { ...data, history: data.history.map((h) => (h === existing ? entry : h)) }
  // Marking another chapter from the grid must not change the resume destination.
  return {
    ...data,
    history: mode === 'replace' ? [...data.history, entry] : [entry, ...data.history],
  }
}

export function markStudied(chapter: ReaderChapter, numbers: number[]) {
  const verses = numbers.filter((n) => chapter.verseNumbers.includes(n))
  if (!verses.length) return Promise.resolve(false)
  return updateStudy((data) =>
    withReadVerses(
      data,
      {
        book: chapter.selectedBook.id,
        chapter: chapter.chapter,
        translation: chapter.translation,
      },
      verses
    )
  )
}
