import { useState } from 'react'

const prefix = 'bible-reader:'
export function readReaderState<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(prefix + key)
    return saved === null ? fallback : JSON.parse(saved)
  } catch {
    return fallback
  }
}
export function writeReaderState<T>(key: string, value: T) {
  try {
    localStorage.setItem(prefix + key, JSON.stringify(value))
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
