import { parsePassageQuery } from '../../shared/passage_query.js'
import { useId, useState } from 'react'
import { router } from '@inertiajs/react'
import { Search } from 'lucide-react'
import { passageUrl, type Translation } from '../../shared/reader_study.js'

export type PassageBook = {
  id: string
  name: string
  chapterCount: number
  chapterVerseCounts: number[]
  chapterVerseNumbers?: Record<number, number[]>
}

export function chapterVerseNumbers(book: PassageBook, chapter: number) {
  const count = book.chapterVerseCounts[chapter - 1] ?? 0
  return book.chapterVerseNumbers?.[chapter] ?? Array.from({ length: count }, (_, i) => i + 1)
}

type Suggestion = { book: string; chapter: number; verse?: number; end?: number; label: string }

function suggestionsFor(query: string, books: PassageBook[]): Suggestion[] {
  const match = parsePassageQuery(query, true)
  if (!match) return []
  const { chapterText, verseText, endText } = match
  return books
    .filter((book) => match.matches(book.name))
    .flatMap((book): Suggestion[] => {
      const chapter = chapterText ? Number(chapterText) : 1
      if (chapter < 1 || chapter > book.chapterCount) return []
      if (verseText !== undefined) {
        const numbers = chapterVerseNumbers(book, chapter)
        if (endText) {
          const verse = Number(verseText)
          const end = Number(endText)
          return numbers.includes(verse) && numbers.includes(end) && end >= verse
            ? [
                {
                  book: book.id,
                  chapter,
                  verse,
                  end,
                  label: book.name + ' ' + chapter + ':' + verse + '–' + end,
                },
              ]
            : []
        }
        return numbers
          .filter((verse) => String(verse).startsWith(verseText))
          .map((verse) => ({
            book: book.id,
            chapter,
            verse,
            label: `${book.name} ${chapter}:${verse}`,
          }))
      }
      if (!chapterText) return [{ book: book.id, chapter, label: book.name }]
      return Array.from({ length: book.chapterCount }, (_, index) => index + 1)
        .filter((number) => String(number).startsWith(chapterText))
        .map((number) => ({ book: book.id, chapter: number, label: `${book.name} ${number}` }))
    })
    .slice(0, 8)
}

export default function PassageSearch({
  books,
  translation,
  threads,
  hideLabel,
  onNavigate,
}: {
  books: PassageBook[]
  translation: Translation | 'esv'
  threads?: string | null
  hideLabel?: boolean
  onNavigate?: (verse?: number) => void
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const suggestions = suggestionsFor(query, books)
  const expanded = open && query.trim().length > 0

  const navigate = (suggestion: Suggestion) => {
    const url = new URL(
      passageUrl(
        suggestion.book,
        suggestion.chapter,
        translation,
        suggestion.verse,
        suggestion.end
      ),
      window.location.origin
    )
    if (threads) url.searchParams.set('threads', threads)
    setOpen(false)
    router.visit(url.pathname + url.search + url.hash, {
      preserveScroll: !!onNavigate,
      preserveState: !!onNavigate,
      onSuccess: () => {
        setQuery('')
        onNavigate?.(suggestion.verse)
      },
    })
  }

  return (
    <div
      className="passage-search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <label className={hideLabel ? 'sr-only' : undefined} htmlFor={id}>
        Jump to passage
      </label>
      <div className="passage-search__input">
        <Search size={15} aria-hidden="true" />
        <input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? `${id}-results` : undefined}
          aria-activedescendant={
            expanded && suggestions[active] ? `${id}-option-${active}` : undefined
          }
          autoComplete="off"
          spellCheck={false}
          placeholder="Book, chapter or verse…"
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
            setOpen(true)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              setOpen(false)
            } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
              event.preventDefault()
              setOpen(true)
              if (suggestions.length)
                setActive(
                  (index) =>
                    (index + (event.key === 'ArrowDown' ? 1 : -1) + suggestions.length) %
                    suggestions.length
                )
            } else if (event.key === 'Enter' && suggestions[active]) {
              event.preventDefault()
              navigate(suggestions[active])
            }
          }}
        />
      </div>
      {expanded && (
        <div className="passage-search__menu">
          <ul id={`${id}-results`} role="listbox" aria-label="Passage suggestions">
            {suggestions.map((suggestion, index) => (
              <li
                key={suggestion.label}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={active === index}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => navigate(suggestion)}
                onMouseMove={() => setActive(index)}
              >
                {suggestion.label}
              </li>
            ))}
          </ul>
          {!suggestions.length && <p role="status">No matching passage. Try John 3:16.</p>}
        </div>
      )}
    </div>
  )
}
