import { workspaceKey } from '~/lib/workspace'
import { recordActivity } from './use_activity'
import { useEffect, useState } from 'react'

type HistoryEntry = { reference: string; kind: 'connections' | 'passage' }
const storageKey = 'bible.cross-reference-history'

function readHistory(): HistoryEntry[] {
  const stored: unknown = JSON.parse(localStorage.getItem(workspaceKey(storageKey)) ?? '[]')
  if (!Array.isArray(stored)) return []
  const seen = new Set<string>()
  return stored
    .filter((entry): entry is HistoryEntry => {
      if (
        !entry ||
        typeof entry.reference !== 'string' ||
        entry.reference.length > 100 ||
        !/^.+ [1-9]\d*:[1-9]\d*(?:-[1-9]\d*)?$/.test(entry.reference) ||
        !['connections', 'passage'].includes(entry.kind) ||
        seen.has(entry.reference)
      )
        return false
      seen.add(entry.reference)
      return true
    })
    .slice(0, 10)
}

export default function useReferenceHistory() {
  const [history, setHistory] = useState<HistoryEntry[]>([])

  useEffect(() => {
    const restore = () => {
      try {
        setHistory(readHistory())
      } catch {
        /* Storage may be unavailable or malformed. */
      }
    }
    restore()
    const sync = (event: StorageEvent) => {
      if (event.key === workspaceKey(storageKey) || event.key === null) restore()
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const remember = (reference: string, kind: HistoryEntry['kind']) => {
    const normalized = reference.replace(/–/g, '-')
    if (kind === 'connections')
      void recordActivity({
        event: 'referenceLookups',
        unique: { kind: 'references', id: normalized },
      })
    let previous = history
    try {
      previous = readHistory()
    } catch {
      /* Keep in-memory history if storage is blocked. */
    }
    const next = [
      { reference: normalized, kind },
      ...previous.filter((entry) => entry.reference !== normalized),
    ].slice(0, 10)
    setHistory(next)
    try {
      localStorage.setItem(workspaceKey(storageKey), JSON.stringify(next))
    } catch {
      /* Browsing still works without storage. */
    }
  }

  return { history, remember }
}
