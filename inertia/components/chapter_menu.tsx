import { useEffect, useLayoutEffect, useRef } from 'react'
import { updateStudy, withReadVerses } from '~/hooks/use_study'
import type { Translation } from '../../shared/reader_study.js'
import { chapterVerseNumbers, type PassageBook } from './passage_search'

export type ChapterTarget = {
  book: PassageBook
  chapter: number
  translation: Translation
  x: number
  y: number
}

export default function ChapterMenu({
  target,
  completed,
  onClose,
}: {
  target: ChapterTarget
  completed: number
  onClose: () => void
}) {
  const menu = useRef<HTMLDivElement>(null)
  const { book, chapter, translation } = target
  const numbers = chapterVerseNumbers(book, chapter)

  useLayoutEffect(() => {
    const node = menu.current!
    const position = () => {
      const left = Math.max(8, Math.min(target.x, window.innerWidth - node.offsetWidth - 8))
      const top = Math.max(8, Math.min(target.y, window.innerHeight - node.offsetHeight - 8))
      node.style.left = left + 'px'
      node.style.top = top + 'px'
      node.style.transformOrigin = `${target.x - left}px ${target.y - top}px`
    }
    node.showPopover()
    position()
    node.querySelector('button')?.focus({ preventScroll: true })
    window.addEventListener('resize', position)
    return () => window.removeEventListener('resize', position)
  }, [target])

  useEffect(() => {
    // Listen for a new press, so releasing the opening right-click cannot dismiss the menu.
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) onClose()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape, true)
    }
  }, [onClose])

  function mark(read: boolean) {
    onClose()
    void updateStudy((data) =>
      withReadVerses(data, { book: book.id, chapter, translation }, read ? numbers : [], 'replace')
    )
  }

  return (
    <div
      ref={menu}
      popover="manual"
      className="chapter-menu"
      role="group"
      aria-label={`${book.name} ${chapter} reading progress`}
    >
      <p>
        {book.name} {chapter} · {completed} of {numbers.length} verses read
      </p>
      {completed < numbers.length && (
        <button type="button" onClick={() => mark(true)}>
          Mark chapter as read
        </button>
      )}
      {completed > 0 && (
        <button type="button" onClick={() => mark(false)}>
          Mark chapter as unread
        </button>
      )}
    </div>
  )
}
