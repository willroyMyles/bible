import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { router, usePage } from '@inertiajs/react'
import { readReaderState, useReaderState } from '~/hooks/use_reader_workspace'
import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import EsvReader, { type EsvChapter } from '~/components/esv_reader'
import StudyReader, { type ReaderChapter } from '~/components/study_reader'
import { passageLabel, passageUrl } from '../../shared/reader_study.js'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import type { ReaderAtlasEntry } from '../../shared/study_atlas'
import { useStudy } from '~/hooks/use_study'
import PassageSearch, { type PassageBook } from '~/components/passage_search'
import ChapterMenu, { type ChapterTarget } from '~/components/chapter_menu'
import { chapterProgress, useChapterToasts } from '~/components/chapter_progress'

type Book = PassageBook & { testament: string }
type Props = (EsvChapter | (ReaderChapter & { studyEntries: ReaderAtlasEntry[] })) & {
  unavailable?: { verse: number; endVerse: number }
  books: Book[]
  threads?: ReaderChapter['threads']
  threadVerse?: number
  studyEntries?: ReaderAtlasEntry[]
}

export default function Bible(props: Props) {
  const { books, selectedBook, chapter, translation, translationName } = props
  const { data, ready, error } = useStudy()
  const { url } = usePage()
  const [booksCollapsed, setBooksCollapsed] = useReaderState(
    'books-collapsed',
    typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches
  )
  const hasPassage = /[?&](book|reference|chapter|verse)=/.test(url)
  useEffect(() => {
    if (hasPassage) return
    if (!ready && !error) return
    const last = data.history[0]
    const saved = readReaderState<string | null>('last-passage', null)
    const destination = last?.endVerse
      ? passageUrl(last.book, last.chapter, last.translation, last.verse, last.endVerse)
      : saved?.startsWith('/bible?')
        ? saved
        : last
          ? passageUrl(last.book, last.chapter, last.translation, last.verse)
          : passageUrl(selectedBook.id, chapter, translation)
    const params = new URL(destination, window.location.origin).searchParams
    const requestedTranslation = new URLSearchParams(url.split('?')[1]).get('translation')
    if (requestedTranslation) params.set('translation', requestedTranslation)
    router.visit(`/bible?${params}`, { replace: true })
  }, [hasPassage, ready, error, data.history, selectedBook.id, chapter, translation, url])
  const [menu, setMenu] = useState<ChapterTarget | null>(null)
  useChapterToasts(books, translation)
  const progress = useMemo(() => {
    const chapters = new Map<
      string,
      { count: number; read: boolean; status: string; style?: CSSProperties }
    >()
    const byId = new Map(books.map((book) => [book.id, book]))
    for (const visit of data.history) {
      if (visit.translation !== translation || !visit.completed.length) continue
      const book = byId.get(visit.book)
      if (!book) continue
      const { count, total, read } = chapterProgress(book, visit)
      if (!count) continue
      chapters.set(`${book.id}:${visit.chapter}`, {
        count,
        read,
        status: read ? 'Read' : `${count} of ${total} verses read`,
        style: read
          ? undefined
          : ({ '--chapter-progress': `${(count / total) * 100}%` } as CSSProperties),
      })
    }
    return chapters
  }, [books, data.history, translation])

  const openMenu = (event: React.MouseEvent, bookId: string, number: number) => {
    if (!ready || translation === 'esv') return
    const book = books.find((entry) => entry.id === bookId)
    if (!book?.chapterVerseCounts[number - 1]) return
    event.preventDefault()
    setMenu({ book, chapter: number, translation, x: event.clientX, y: event.clientY })
  }
  const reader = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const revealChapter = (focus = false) => {
    const list = document.getElementById('bible-books-list')
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!list || !current) return
    const book = current.closest('details')
    if (book) book.open = true
    list.scrollTop +=
      current.getBoundingClientRect().top -
      list.getBoundingClientRect().top -
      (list.clientHeight - current.getBoundingClientRect().height) / 2
    if (focus) {
      current.focus({ preventScroll: true })
      if (window.matchMedia('(max-width: 720px)').matches)
        list.closest('nav')?.scrollIntoView({ block: 'center' })
    }
  }
  useEffect(() => {
    if (!booksCollapsed) revealChapter()
  }, [booksCollapsed, selectedBook.id, chapter, hasPassage])
  const openChapter = () => {
    setBooksCollapsed(false)
    requestAnimationFrame(() => revealChapter(true))
  }
  const showChapter = (verse?: number) => {
    if (window.matchMedia('(max-width: 720px)').matches) setBooksCollapsed(true)
    if (verse) return
    reader.current?.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
    if (window.matchMedia('(max-width: 720px)').matches) {
      reader.current?.scrollIntoView({ block: 'start' })
    }
  }

  if (!hasPassage) return null
  if (props.unavailable) {
    const { verse, endVerse } = props.unavailable
    return (
      <Page
        title={passageLabel(selectedBook.id, chapter, verse, endVerse)}
        description={'This passage includes a verse omitted from ' + translationName + '.'}
      >
        <div className="study-actions">
          <Link
            className="btn btn--primary"
            href={passageUrl(selectedBook.id, chapter, 'kjv', verse, endVerse)}
          >
            Open in KJV
          </Link>
          <Link
            className="btn btn--secondary"
            href={passageUrl(selectedBook.id, chapter, translation)}
          >
            Read {selectedBook.name} {chapter} in {translation.toUpperCase()}
          </Link>
        </div>
      </Page>
    )
  }

  return (
    <Page title="Bible" hideTitle>
      <Head title={`${selectedBook.name} ${chapter} · Bible`} />
      <div className="bible-reader" data-books-collapsed={booksCollapsed}>
        <nav className="bible-books" aria-label="Bible books and chapters">
          <div className="bible-books__header">
            <button
              type="button"
              className="app-icon-button bible-books__toggle"
              aria-label={booksCollapsed ? 'Expand books panel' : 'Collapse books panel'}
              title={booksCollapsed ? 'Expand books panel' : 'Collapse books panel'}
              aria-expanded={!booksCollapsed}
              aria-controls="bible-books-list"
              onClick={() => (booksCollapsed ? openChapter() : setBooksCollapsed(true))}
              onContextMenu={
                booksCollapsed ? (event) => openMenu(event, selectedBook.id, chapter) : undefined
              }
            >
              {booksCollapsed && (
                <span className="books-current">
                  {selectedBook.name} {chapter}
                </span>
              )}
              {booksCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <div className="bible-books__search" hidden={booksCollapsed}>
              <PassageSearch
                books={books}
                translation={translation}
                threads={props.threads}
                onNavigate={showChapter}
              />
            </div>
          </div>
          <div className="bible-books__list" id="bible-books-list" hidden={booksCollapsed}>
            <div className="bible-books__intro">
              <h2>Books of the Bible</h2>
              <span>66 books · {translationName}</span>
            </div>
            {['Old Testament', 'New Testament'].map((testament) => (
              <section key={testament} aria-label={testament}>
                <h3 className="tag">{testament}</h3>
                {books
                  .filter((book) => book.testament === testament)
                  .map((book) => (
                    <details
                      className="bible-book"
                      key={`${book.id}-${book.id === selectedBook.id}`}
                      open={book.id === selectedBook.id || undefined}
                    >
                      <summary>
                        <ChevronRight size={15} aria-hidden="true" />
                        <span>{book.name}</span>
                        <span
                          className="bible-book__count"
                          aria-label={`${book.chapterCount} chapters`}
                        >
                          {book.chapterCount}
                        </span>
                      </summary>
                      <div className="bible-chapters" aria-label={`${book.name} chapters`}>
                        {Array.from({ length: book.chapterCount }, (_, index) => index + 1).map(
                          (number) => {
                            const progressEntry = progress.get(`${book.id}:${number}`)
                            const status =
                              translation === 'esv'
                                ? undefined
                                : (progressEntry?.status ?? 'Unread')
                            return (
                              <Link
                                key={number}
                                href={
                                  passageUrl(book.id, number, translation) +
                                  (props.threads ? `&threads=${props.threads}` : '')
                                }
                                aria-label={`${book.name} ${number}`}
                                data-read={progressEntry?.read || undefined}
                                aria-description={status}
                                title={status}
                                style={progressEntry?.style}
                                onContextMenu={(event) => openMenu(event, book.id, number)}
                                aria-current={
                                  book.id === selectedBook.id && chapter === number
                                    ? 'page'
                                    : undefined
                                }
                                preserveState
                                preserveScroll
                                onSuccess={() => showChapter()}
                              >
                                {number}
                              </Link>
                            )
                          }
                        )}
                      </div>
                    </details>
                  ))}
              </section>
            ))}
          </div>
        </nav>

        {menu && (
          <ChapterMenu
            target={menu}
            completed={progress.get(`${menu.book.id}:${menu.chapter}`)?.count ?? 0}
            onClose={() => setMenu(null)}
          />
        )}
        {props.translation === 'esv' ? (
          <EsvReader key={url} chapter={props} readerRef={reader} headingRef={heading} />
        ) : (
          <StudyReader
            key={`${selectedBook.id}:${chapter}:${translation}:${props.verse ?? ''}:${props.endVerse ?? ''}`}
            chapter={props}
            onChapterContextMenu={openMenu}
            studyEntries={props.studyEntries}
            readerRef={reader}
            headingRef={heading}
          />
        )}
      </div>
    </Page>
  )
}

Bible.layout = [AppLayout]
