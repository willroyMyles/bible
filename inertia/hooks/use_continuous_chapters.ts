import { useEffect, useRef, useState, type RefObject } from 'react'
import { recordActivity } from './use_activity'
import type { ReaderChapter } from '~/components/study_reader'

const none: ReaderChapter[] = []
export function useContinuousChapters(
  c: ReaderChapter,
  enabled: boolean,
  readerRef: RefObject<HTMLElement | null>
) {
  const loadRef = useRef<HTMLDivElement>(null)
  const [extra, setExtra] = useState<ReaderChapter[]>([])
  const [loading, setLoading] = useState(false)
  const loadingRequest = useRef<AbortController | null>(null)
  useEffect(() => () => loadingRequest.current?.abort(), [])
  const [loadError, setLoadError] = useState('')
  // Limit retained translations, annotations and DOM. Continue from the
  // last chapter as a new reader page at the end of each window.
  const next = extra.length >= 5 ? null : (extra.at(-1) ?? c).next
  async function loadNext() {
    if (!next || loadingRequest.current) return
    const controller = new AbortController()
    loadingRequest.current = controller
    setLoading(true)
    setLoadError('')
    try {
      const url = new URL(next.href, window.location.origin)
      const response = await fetch(`/bible/chapter${url.search}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
      if (!response.ok)
        throw new Error('Unable to load the next chapter. Check your connection and retry.')
      const result = (await response.json()) as ReaderChapter
      setExtra((items) => [...items, result])
      void recordActivity({ event: 'continuousChaptersLoaded' })
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load chapter.')
    } finally {
      loadingRequest.current = null
      setLoading(false)
    }
  }
  useEffect(() => {
    if (!enabled || !next || loading || loadError || !loadRef.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadNext()
      },
      {
        root: window.matchMedia('(max-width: 720px)').matches ? null : readerRef.current,
        rootMargin: '100px',
      }
    )
    observer.observe(loadRef.current)
    return () => observer.disconnect()
  })

  return { extra: enabled ? extra : none, next, loadRef, loadError, loading, loadNext }
}
