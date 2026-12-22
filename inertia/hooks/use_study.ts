import type { ReaderChapter } from '~/components/study_reader'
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

// Only notify for local edits once they have been saved, never for loads or imports.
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
  visit: Omit<ReadingVisit, 'updatedAt' | 'completed' | 'studyProgress'>,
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
  return updateStudy((data) => {
    const existing = data.history.find(
      (h) =>
        h.book === visit.book && h.chapter === visit.chapter && h.translation === visit.translation
    )
    // Include notes saved before study actions tracked progress. Do this once
    // per chapter so a later explicit “Mark passage unread” stays in effect.
    let previous = existing?.completed ?? []
    if (chapterNumbers && !existing?.studyProgress) {
      const ranges = [...data.annotations, ...data.questions].filter(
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
      studyProgress: existing?.studyProgress || !!chapterNumbers,
      completed: unmark
        ? previous.filter((v) => !completed.includes(v))
        : [...new Set([...previous, ...completed])],
      updatedAt: new Date().toISOString(),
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
    // A whole-chapter decision supersedes progress inferred from older notes.
    ...(mode === 'replace' ? { studyProgress: true } : {}),
    completed:
      mode === 'replace' ? numbers : [...new Set([...(existing?.completed ?? []), ...numbers])],
    updatedAt: new Date().toISOString(),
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
