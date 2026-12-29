import { formatNumber } from '../../shared/format_number.js'
import { useMemo, useState } from 'react'
import { BookCheck, Check, X } from 'lucide-react'
import { toast } from 'sonner'
import { useModal } from '~/hooks/use_modal'
import { updateStudy, useStudy } from '~/hooks/use_study'
import { bookCatalog } from '../../shared/bible_catalog.js'
import type { TranslationCoverage } from '../../shared/dashboard.js'
import { withOutsideReading, type ReadVerse, type Translation } from '../../shared/reader_study.js'
import { chapterVerseNumbers, type PassageBook } from './passage_search'
import { readingProgressProps } from './chapter_progress'
import '~/css/study.css'
import '~/css/log_reading.css'

type Props = {
  translation: Translation
  book: string
  chapter: number
} & (
  { books: PassageBook[]; editions?: never } | { editions: TranslationCoverage[]; books?: never }
)

function editionBooks(edition: TranslationCoverage): PassageBook[] {
  return bookCatalog
    .map(({ id, name }) => {
      const counts = edition.counts[id] ?? []
      return {
        id,
        name,
        chapterCount: counts.length,
        chapterVerseCounts: counts,
        chapterVerseNumbers: Object.fromEntries(
          counts.flatMap((_, index) => {
            const numbers = edition.exceptions[`${id}:${index + 1}`]
            return numbers ? [[index + 1, numbers]] : []
          })
        ),
      }
    })
    .filter((book) => book.chapterCount)
}

const modes = ['Verses', 'Chapters', 'Books'] as const
const verseKey = ({ book, chapter, verse }: ReadVerse) => `${book}:${chapter}:${verse}`

function ReadingDialog({ onClose, ...props }: Props & { onClose: () => void }) {
  const { dialog, close } = useModal(onClose)
  const { data, error } = useStudy()
  const [saving, setSaving] = useState(false)
  const [translation, setTranslation] = useState(props.translation)
  const [mode, setMode] = useState<(typeof modes)[number]>('Verses')
  const [bookId, setBookId] = useState(props.book)
  const [chapter, setChapter] = useState(props.chapter)
  const [selected, setSelected] = useState(new Map<string, ReadVerse>())
  const books = useMemo(
    () => props.books ?? editionBooks(props.editions.find((t) => t.code === translation)!),
    [props.books, props.editions, translation]
  )
  const book = books.find((b) => b.id === bookId) ?? books[0]
  const saved = useMemo(() => {
    const read = new Set<string>()
    for (const visit of data.history) {
      if (visit.translation !== translation) continue
      for (const verse of visit.completed)
        read.add(verseKey({ book: visit.book, chapter: visit.chapter, verse }))
    }
    return read
  }, [data.history, translation])

  const groups = useMemo(() => {
    const verses = (b: PassageBook, n: number) =>
      chapterVerseNumbers(b, n).map((verse) => ({ book: b.id, chapter: n, verse }))
    const chapters = (b: PassageBook) => b.chapterVerseCounts.map((_, i) => verses(b, i + 1))
    if (mode === 'Books') return books.map((b) => ({ label: b.name, verses: chapters(b).flat() }))
    if (mode === 'Chapters')
      return chapters(book).map((list, i) => ({ label: String(i + 1), verses: list }))
    return verses(book, chapter).map((v) => ({ label: String(v.verse), verses: [v] }))
  }, [books, book, chapter, mode])
  const options = groups.map(({ label, verses }) => {
    const unread = verses.filter((v) => !saved.has(verseKey(v)))
    const count = unread.filter((v) => selected.has(verseKey(v))).length
    return { label, unread, count, read: verses.length - unread.length }
  })
  const visible = options.flatMap((item) => item.unread)
  const all = visible.length > 0 && visible.every((v) => selected.has(verseKey(v)))

  function toggle(verses: ReadVerse[], remove: boolean) {
    const next = new Map(selected)
    for (const v of verses) {
      if (remove) next.delete(verseKey(v))
      else next.set(verseKey(v), v)
    }
    setSelected(next)
  }

  async function save() {
    setSaving(true)
    const verses = [...selected.values()]
    const now = new Date().toISOString()
    const success = await updateStudy(
      (study) => withOutsideReading(study, translation, verses, now),
      'outside'
    )
    if (!success) {
      setSaving(false)
      return
    }
    await close()
    toast.success(
      `${formatNumber(verses.length)} ${verses.length === 1 ? 'verse' : 'verses'} marked as read · ${translation.toUpperCase()}`
    )
  }

  return (
    <dialog
      ref={dialog}
      className="reader-settings-modal reading-log"
      aria-labelledby="reading-log-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!saving) void close()
      }}
    >
      <div className="reader-settings-modal__panel">
        <header className="reader-settings-modal__header">
          <div>
            <h2 id="reading-log-title">Log reading</h2>
            <p>Select passages you read outside the app.</p>
          </div>
          <button
            type="button"
            className="iconbtn"
            aria-label="Close reading log"
            disabled={saving}
            onClick={close}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="reader-settings-modal__body">
          <fieldset disabled={saving} className="reading-log__fields">
            <div className="reading-log__modes" role="group" aria-label="Select by">
              {modes.map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={mode === name}
                  onClick={() => setMode(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="reading-log__selectors">
              {props.editions && (
                <label>
                  Translation
                  <select
                    value={translation}
                    disabled={selected.size > 0}
                    onChange={(event) => setTranslation(event.target.value as Translation)}
                  >
                    {props.editions.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.code.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {mode !== 'Books' && (
                <label className="reading-log__book">
                  Book
                  <select
                    value={book.id}
                    onChange={(event) => {
                      setBookId(event.target.value)
                      setChapter(1)
                    }}
                  >
                    {books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {mode === 'Verses' && (
                <label>
                  Chapter
                  <select
                    value={chapter}
                    onChange={(event) => setChapter(Number(event.target.value))}
                  >
                    {book.chapterVerseCounts.map((_, i) => (
                      <option key={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="reading-log__actions">
              <span>
                {translation.toUpperCase()} · {groups.length}{' '}
                {groups.length === 1 ? mode.slice(0, -1).toLowerCase() : mode.toLowerCase()}
              </span>
              <button type="button" disabled={!visible.length} onClick={() => toggle(visible, all)}>
                {all ? 'Deselect all' : 'Select all'}
              </button>
            </div>
            <div className="reading-log__grid" data-mode={mode} role="group" aria-label={mode}>
              {options.map(({ label, unread, count, read }) => {
                const done = unread.length === 0
                const checked = !done && count === unread.length
                const total = read + unread.length
                const status = done ? 'Already read' : `${read} of ${total} read, ${count} selected`
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={done}
                    aria-label={
                      mode === 'Books'
                        ? label
                        : `${mode === 'Verses' ? 'Verse' : 'Chapter'} ${label}`
                    }
                    {...readingProgressProps(read, total, status)}
                    aria-pressed={checked || (count ? 'mixed' : false)}
                    onClick={() => toggle(unread, checked)}
                  >
                    {label}
                    {done && <Check size={12} aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
          </fieldset>
        </div>
        <footer className="reader-settings-modal__footer">
          {error && <p role="alert">{error}</p>}
          <div className="reading-log__actions">
            <span role="status">
              {formatNumber(selected.size)} {selected.size === 1 ? 'verse' : 'verses'} selected
            </span>
            {selected.size > 0 && (
              <button type="button" disabled={saving} onClick={() => setSelected(new Map())}>
                Clear selection
              </button>
            )}
          </div>
          <div className="reading-log__buttons">
            <button type="button" className="btn btn--secondary" disabled={saving} onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={saving || !selected.size}
              onClick={save}
            >
              {saving ? 'Saving…' : 'Mark as read'}
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  )
}

export default function LogReading(props: Props) {
  const [open, setOpen] = useState(false)
  const { ready } = useStudy()
  return (
    <>
      <button
        type="button"
        className="btn btn--secondary reading-log-trigger"
        aria-haspopup="dialog"
        disabled={!ready}
        onClick={() => setOpen(true)}
      >
        <BookCheck size={16} aria-hidden="true" /> Log reading
      </button>
      {open && <ReadingDialog {...props} onClose={() => setOpen(false)} />}
    </>
  )
}
