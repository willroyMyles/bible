import { useEffect, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { Columns2 } from 'lucide-react'
import { captureReadingPosition } from '~/lib/reading_position'
import {
  readingDuration,
  translations,
  translationSourceUrl,
  type Translation,
} from '../../shared/reader_study.js'
import type { ReaderChapter } from './study_reader'
import { wordCount } from '../../shared/dashboard.js'

export function readingTime(chapter: ReaderChapter, pace: number, from = 1) {
  const words = chapter.verseDetails.reduce(
    (total, verse) => total + (verse.number >= from ? wordCount(verse.text) : 0),
    0
  )
  return readingDuration(words, pace)
}

export function ParallelPicker({
  primary,
  value,
  options,
  onChange,
}: {
  primary: Translation
  value?: Translation
  options: readonly string[]
  onChange: (code: Translation | '') => void
}) {
  if (value)
    return (
      <button
        type="button"
        className="parallel-picker"
        title="Close split view"
        aria-label="Close split view"
        data-active="true"
        onClick={() => onChange('')}
      >
        <Columns2 size={17} />
        {value.toUpperCase()}
      </button>
    )
  return (
    <label className="parallel-picker" title="Parallel translation">
      <Columns2 size={17} />
      <select
        aria-label="Parallel translation"
        value=""
        onChange={(e) => onChange(e.target.value as Translation | '')}
      >
        <option value="">Single translation</option>
        {translations
          .filter((t) => t.code !== primary && options.includes(t.code))
          .map((t) => (
            <option value={t.code} key={t.code}>
              {t.code.toUpperCase()} · {t.name}
            </option>
          ))}
      </select>
    </label>
  )
}

// Aligning verses can replace entire paragraphs. Animate the outgoing text while
// React lays out the new paragraphs and restores the same verse underneath.
export function changeParallel(
  reader: HTMLElement | null,
  action: 'open' | 'close',
  update: () => void
) {
  const commit = () => {
    const restore = captureReadingPosition(reader)
    flushSync(update)
    restore?.()
  }
  if (!reader || matchMedia('(prefers-reduced-motion: reduce)').matches) return commit()
  if (
    document.startViewTransition &&
    CSS.supports('selector(:active-view-transition-type(parallel))') &&
    CSS.supports('view-transition-name: match-element')
  ) {
    document.startViewTransition({ types: ['parallel'], update: commit })
    return
  }

  // Older browsers can slide the live column before removing its rows.
  if (action === 'open') commit()
  const rows = reader.querySelectorAll('.parallel-text')
  const animations = Array.from(rows, (row) =>
    row.animate(
      [
        { transform: 'translateX(35%)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 190, easing: 'ease-out', direction: action === 'open' ? 'normal' : 'reverse' }
    )
  )
  if (action === 'close') void Promise.allSettled(animations.map((a) => a.finished)).then(commit)
}

export function useParallel(
  chapter: ReaderChapter,
  code: Translation | undefined,
  reader: RefObject<HTMLElement | null>
) {
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<{
    key: string
    verses?: Map<number, string>
    copyright?: string
  }>()
  const url = code
    ? '/bible/chapter?book=' +
      chapter.selectedBook.id +
      '&chapter=' +
      chapter.chapter +
      '&translation=' +
      code
    : ''
  const key = url + ':' + attempt
  // Do not show a stale pair for a frame when reopening the same translation.
  if (result && !url) setResult(undefined)
  const current = url && result?.key === key ? result : undefined
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    void fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error()
        const data: ReaderChapter = await response.json()
        if (
          data.translation !== code ||
          data.selectedBook.id !== chapter.selectedBook.id ||
          data.chapter !== chapter.chapter
        )
          throw new Error()
        const verses = new Map(data.verseDetails.map((v) => [v.number, v.text]))
        if (controller.signal.aborted) return
        changeParallel(reader.current, 'open', () => {
          if (!controller.signal.aborted) setResult({ key, verses, copyright: data.copyright })
        })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key })
      })
    return () => controller.abort()
  }, [url, key, code, chapter.selectedBook.id, chapter.chapter, reader])
  const status = !code ? null : !current ? (
    <p role="status" className="parallel-notice">
      Loading {code.toUpperCase()}…
    </p>
  ) : !current.verses ? (
    <p role="alert" className="parallel-notice">
      Couldn’t load {code.toUpperCase()}. <button onClick={() => retry((n) => n + 1)}>Retry</button>
    </p>
  ) : null
  const source =
    current?.verses && code ? (
      <p className="bible-reading__source">
        <a href={translationSourceUrl(code)} target="_blank" rel="noreferrer">
          {code.toUpperCase()}
        </a>{' '}
        · {current.copyright}
      </p>
    ) : null
  return { verses: current?.verses, status, source }
}
