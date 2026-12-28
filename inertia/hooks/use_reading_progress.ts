import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { ReaderChapter } from '~/components/study_reader'
import { wordCount } from '../../shared/dashboard.js'
import type { ReaderPreferences, ReadingVisit } from '../../shared/reader_study.js'
import { firstVisibleVerseIndex } from './use_position_saver'
import { markStudied } from './use_study'

type Verse = ReaderChapter['verseDetails'][number]

export function useReadingProgress(
  readerRef: RefObject<HTMLElement | null>,
  stickyHeader: RefObject<HTMLElement | null>,
  chapter: ReaderChapter,
  extra: ReaderChapter[],
  preferences: ReaderPreferences,
  history: ReadingVisit[],
  enabled: boolean,
  continuous: boolean,
  section: number
) {
  const { autoMark, autoMarkVerses, readingBar, readingPace, mode } = preferences
  const elapsed = useRef(new WeakMap<Verse, number>())
  const completed = useRef(new WeakSet<Verse>())

  // Keep explicit marks in sync without restarting the clock on every position save.
  useLayoutEffect(() => {
    for (const target of [chapter, ...extra]) {
      const visit = history.find(
        (h) =>
          h.book === target.selectedBook.id &&
          h.chapter === target.chapter &&
          h.translation === target.translation
      )
      const read = new Set(visit?.completed)
      for (const verse of target.verseDetails) {
        if (read.has(verse.number)) completed.current.add(verse)
        else if (completed.current.delete(verse)) elapsed.current.delete(verse)
      }
    }
  }, [chapter, extra, history])

  useLayoutEffect(() => {
    const reader = readerRef.current
    if (!reader || !enabled) return
    const chapters = [chapter, ...extra]
    const headings = reader.querySelectorAll('.study-continued > h2')
    const guide = reader.querySelector<HTMLElement>('.study-reading-guide')
    const end =
      autoMark && mode !== 'passage' && !(continuous && chapter.next)
        ? reader.querySelector('.study-end-marker')
        : null
    const times = elapsed.current
    const verses = chapters.flatMap((target) =>
      target.verseDetails.map((verse) => ({
        chapter: target,
        verse,
        // Allow twice the selected pace, with a short minimum for very short verses.
        required: Math.max(600, (wordCount(verse.text) * 30000) / readingPace),
      }))
    )
    type Item = (typeof verses)[number]
    const remaining = (item: Item) =>
      completed.current.has(item.verse)
        ? 0
        : Math.max(0, item.required - (times.get(item.verse) ?? 0))
    const byId = new Map(
      verses.map((item) => [
        [item.chapter.selectedBook.id, item.chapter.chapter, item.verse.number].join(':'),
        item,
      ])
    )
    const getNodes = () => reader.querySelectorAll<HTMLElement>('[data-reading-verse]')
    const getRows = (elements: NodeListOf<HTMLElement>) =>
      Array.from(elements, ({ dataset: d }) =>
        byId.get([d.readingBook, d.readingChapter, d.readingVerse].join(':'))!
      )

    let nodes = getNodes()
    let rows = getRows(nodes)

    // Spend each interval once, in reading order, and never on text below the viewport.
    let visible: Item[] = []
    let last = performance.now()
    const account = () => {
      const now = performance.now()
      let available = now - last
      last = now
      for (const item of visible) {
        if (available <= 0) break
        const spent = Math.min(available, remaining(item))
        if (!spent) continue
        times.set(item.verse, (times.get(item.verse) ?? 0) + spent)
        available -= spent
      }
    }
    const finished = (target: ReaderChapter) =>
      verses.every((item) => item.chapter !== target || !remaining(item))
    let first = 0
    let current = 0
    let previousY = 0
    let timer: number | undefined
    let markedEnd = false
    const sample = (crossing: boolean) => {
      account()
      window.clearTimeout(timer)
      visible = []
      if (
        document.hidden ||
        !document.hasFocus() ||
        !reader.getClientRects().length ||
        document.querySelector('dialog[open]')
      )
        return

      // A parallel translation may replace the verse elements after loading.
      if (nodes[first] && !nodes[first].isConnected) {
        nodes = getNodes()
        rows = getRows(nodes)
        crossing = false
      }
      const rect = reader.getBoundingClientRect()
      const bottom = Math.min(window.innerHeight, rect.bottom)
      const top = Math.max(0, rect.top, stickyHeader.current?.getBoundingClientRect().bottom ?? 0)
      const bar = guide?.getBoundingClientRect()
      const line =
        bar && guide?.style.visibility === 'visible'
          ? readingBar === 'ruler'
            ? bar.bottom
            : bar.top + bar.height / 2
          : top + 20
      const y = reader.scrollTop + line - rect.top
      const next = firstVisibleVerseIndex(nodes, line)
      let index = 0
      while (index < headings.length && headings[index].getBoundingClientRect().top <= line) index++
      // A page jump after a long pause is still a jump.
      if (crossing && y > previousY && y - previousY < bottom - top) {
        if (autoMarkVerses && first < next) {
          const marks = new Map<ReaderChapter, number[]>()
          for (const item of rows.slice(first, next)) {
            if (completed.current.has(item.verse) || remaining(item)) continue
            const numbers = marks.get(item.chapter) ?? []
            numbers.push(item.verse.number)
            marks.set(item.chapter, numbers)
          }
          for (const [target, numbers] of marks) void markStudied(target, numbers)
        }
        if (index === current + 1 && finished(chapters[current])) {
          const previous = chapters[current]
          void markStudied(previous, previous.verseNumbers)
        }
      }
      first = next
      current = index
      previousY = y
      for (let i = first; i < nodes.length && nodes[i].getBoundingClientRect().top < bottom; i++) {
        visible.push(rows[i])
      }
      if (end && !markedEnd && end.getBoundingClientRect().bottom <= bottom) {
        const wait = visible.reduce((sum, item) => sum + remaining(item), 0)
        if (!wait && finished(chapter)) {
          markedEnd = true
          void markStudied(chapter, chapter.verseNumbers)
        } else if (wait) timer = window.setTimeout(() => sample(false), Math.ceil(wait))
      }
    }
    const reset = () => sample(false)
    const scroll = () => sample(true)
    reset()
    const observer = new MutationObserver(scroll)
    if (guide) observer.observe(guide, { attributes: true, attributeFilter: ['style'] })
    reader.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('resize', reset)
    window.addEventListener('blur', reset)
    window.addEventListener('focus', reset)
    document.addEventListener('visibilitychange', reset)
    document.addEventListener('focusin', reset)
    return () => {
      account()
      window.clearTimeout(timer)
      observer.disconnect()
      reader.removeEventListener('scroll', scroll)
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('resize', reset)
      window.removeEventListener('blur', reset)
      window.removeEventListener('focus', reset)
      document.removeEventListener('visibilitychange', reset)
      document.removeEventListener('focusin', reset)
    }
  }, [
    readerRef,
    stickyHeader,
    chapter,
    extra,
    enabled,
    continuous,
    autoMark,
    autoMarkVerses,
    readingBar,
    readingPace,
    mode,
    section,
  ])
}
