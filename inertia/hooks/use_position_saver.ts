import { useEffect, type RefObject } from 'react'
import { router } from '@inertiajs/react'
import { writeReaderState } from './use_reader_workspace'
import { passageUrl, type Translation } from '../../shared/reader_study.js'

export function firstVisibleVerseIndex(nodes: NodeListOf<HTMLElement>, top: number) {
  let low = 0
  let high = nodes.length
  while (low < high) {
    const index = (low + high) >>> 1
    if (nodes[index].getBoundingClientRect().bottom > top) high = index
    else low = index + 1
  }
  return low
}
export function firstVisibleVerse(nodes: NodeListOf<HTMLElement>, top: number) {
  return nodes[firstVisibleVerseIndex(nodes, top)]
}
export function usePositionSaver(
  readerRef: RefObject<HTMLElement | null>,
  stickyHeader: RefObject<HTMLElement | null>,
  restoredPosition: RefObject<boolean>,
  positionKey: string,
  translation: Translation,
  searchQuery: string,
  planChapter: boolean
) {
  useEffect(() => {
    const reader = readerRef.current
    if (!reader) return
    let nodes: NodeListOf<HTMLElement> | undefined
    const observer = new MutationObserver(() => {
      nodes = undefined
    })
    observer.observe(reader, { childList: true, subtree: true })
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      timer ??= setTimeout(save, 120)
    }
    const save = () => {
      clearTimeout(timer)
      timer = undefined
      if (!restoredPosition.current || searchQuery || reader.getClientRects().length === 0) return
      const mobile = window.matchMedia('(max-width: 720px)').matches
      const top = Math.max(0, stickyHeader.current?.getBoundingClientRect().bottom ?? 0)
      nodes ??= reader.querySelectorAll<HTMLElement>('[data-reading-verse]')
      const verse = firstVisibleVerse(nodes, top + 20)
      if (!verse) return
      const position = {
        verse: Number(verse.dataset.readingVerse),
        book: verse.dataset.readingBook,
        chapter: Number(verse.dataset.readingChapter),
        offset: verse.getBoundingClientRect().top - top,
        mobile,
        windowY: window.scrollY,
      }
      if (positionKey !== 'position:' + position.book + ':' + position.chapter + ':' + translation)
        writeReaderState(positionKey, position)
      writeReaderState(`position:${position.book}:${position.chapter}:${translation}`, position)
      writeReaderState(
        'last-passage',
        passageUrl(verse.dataset.readingBook!, Number(verse.dataset.readingChapter), translation) +
          (planChapter ? '&plan=chronological' : '')
      )
    }
    reader.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('pagehide', save)
    const stop = router.on('before', save)
    return () => {
      stop()
      observer.disconnect()
      clearTimeout(timer)
      window.removeEventListener('pagehide', save)
      reader.removeEventListener('scroll', schedule)
      window.removeEventListener('scroll', schedule)
    }
  }, [
    positionKey,
    translation,
    readerRef,
    searchQuery,
    planChapter,
    restoredPosition,
    stickyHeader,
  ])
}
