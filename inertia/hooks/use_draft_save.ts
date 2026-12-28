import { useCallback, useEffect, useRef, useState } from 'react'
import { updateStudy, type Collection } from './use_study'
import type { StudyData } from '../../shared/reader_study.js'

type Edit = (data: StudyData) => StudyData
export function useDraftSave(collection: Collection, id: string) {
  const pending = useRef(new Map<string, Edit>())
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const started = useRef(0)
  const [dirty, setDirty] = useState(false)
  const [failed, setFailed] = useState(false)
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    if (!pending.current.size) return
    const edits = [...pending.current.values()]
    pending.current.clear()
    setDirty(false)
    void updateStudy((data) => edits.reduce((d, edit) => edit(d), data), 'edit', {
      collection,
      id,
    }).then((ok) => setFailed(!ok))
  }, [collection, id])
  useEffect(() => {
    const leave = (event: BeforeUnloadEvent) => {
      if (pending.current.size || failed) {
        flush()
        event.preventDefault()
        event.returnValue = ''
      }
    }
    const hide = () => {
      if (document.hidden) flush()
    }
    window.addEventListener('beforeunload', leave)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', hide)
    return () => {
      flush()
      window.removeEventListener('beforeunload', leave)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [flush, failed])
  const queue = (key: string, edit: Edit) => {
    if (!pending.current.size) started.current = Date.now()
    pending.current.set(key, edit)
    clearTimeout(timer.current)
    timer.current = setTimeout(
      flush,
      Math.min(350, Math.max(0, started.current + 2000 - Date.now()))
    )
    setDirty(true)
  }
  return { queue, flush, dirty, failed }
}
