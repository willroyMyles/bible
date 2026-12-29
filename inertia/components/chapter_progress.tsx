import { useEffect, type CSSProperties } from 'react'
import { toast } from 'sonner'
import { onReadingChange } from '~/hooks/use_study'
import type { ReadingVisit } from '../../shared/reader_study.js'
import { chapterVerseNumbers, type PassageBook } from './passage_search'

export function chapterProgress(book: PassageBook, visit: ReadingVisit) {
  const numbers = chapterVerseNumbers(book, visit.chapter)
  const marked = new Set(visit.completed)
  const count = numbers.filter((n) => marked.has(n)).length
  return { count, total: numbers.length, read: count > 0 && count === numbers.length }
}

export function readingProgressProps(
  count: number,
  total: number,
  status = count === total ? 'Read' : `${count} of ${total} verses read`
) {
  const partial = count > 0 && count < total
  return {
    'data-read': partial ? 'partial' : count ? 'true' : undefined,
    'aria-description': status,
    'title': status,
    'style': partial
      ? ({ '--read-progress': `${(count / total) * 100}%` } as CSSProperties)
      : undefined,
  }
}

function ProgressRing({ completed, book }: { completed: number; book: PassageBook }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      role="progressbar"
      aria-label={`Chapters read in ${book.name}`}
      aria-valuenow={completed}
      aria-valuemin={0}
      aria-valuemax={book.chapterCount}
    >
      <circle cx="20" cy="20" r="17" stroke="var(--line-2)" />
      <circle
        cx="20"
        cy="20"
        r="17"
        pathLength="100"
        strokeDasharray="100"
        strokeDashoffset={100 * (1 - completed / book.chapterCount)}
        strokeLinecap="round"
        transform="rotate(-90 20 20)"
      />
      <path d="m13 20 5 5 9-10" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function useChapterToasts(books: PassageBook[], translation: string) {
  useEffect(() => {
    return onReadingChange((before, after) => {
      const previous = new Set(before)
      for (const visit of after) {
        if (visit.translation !== translation || previous.has(visit)) continue
        const book = books.find((b) => b.id === visit.book)
        if (!book) continue
        const inBook = (h: ReadingVisit) => h.book === book.id && h.translation === translation
        const old = before.find((h) => inBook(h) && h.chapter === visit.chapter)
        const read = chapterProgress(book, visit).read
        if (read === Boolean(old && chapterProgress(book, old).read)) continue
        if (!read) {
          toast.dismiss('chapter-read')
          continue
        }
        const completed = after.filter((h) => inBook(h) && chapterProgress(book, h).read).length
        toast.success(`${book.name} ${visit.chapter} marked as read`, {
          id: 'chapter-read',
          position: 'bottom-right',
          className: 'chapter-toast',
          description: `${completed}/${book.chapterCount} ${book.chapterCount === 1 ? 'chapter' : 'chapters'} read`,
          icon: <ProgressRing completed={completed} book={book} />,
        })
      }
    })
  }, [books, translation])
}
