import { workspaceKey } from '~/lib/workspace'
import { passageUrl, type ReadingVisit } from '../../shared/reader_study.js'
import { useState } from 'react'

const prefix = 'bible-reader:'
export function readReaderState<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(workspaceKey(prefix + key))
    return saved === null ? fallback : JSON.parse(saved)
  } catch {
    return fallback
  }
}
export function writeReaderState<T>(key: string, value: T) {
  try {
    localStorage.setItem(workspaceKey(prefix + key), JSON.stringify(value))
  } catch {}
}

export function useReaderState<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => readReaderState(key, fallback))
  const update = (next: T) => {
    writeReaderState(key, next)
    setValue(next)
  }
  return [value, update] as const
}

export function resumeUrl(last?: ReadingVisit) {
  if (last?.endVerse)
    return passageUrl(last.book, last.chapter, last.translation, last.verse, last.endVerse)
  const saved = readReaderState<string>('last-passage', '')
  if (typeof saved === 'string' && saved.startsWith('/bible?')) return saved
  return last ? passageUrl(last.book, last.chapter, last.translation, last.verse) : '/bible'
}
