import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { captureReadingPosition } from '~/lib/reading_position'
import { router, usePage } from '@inertiajs/react'
import { resumeUrl, useReaderState } from '~/hooks/use_reader_workspace'
import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import EsvReader, { type EsvChapter } from '~/components/esv_reader'
import StudyReader, { type ReaderChapter } from '~/components/study_reader'
import { passageLabel, passageUrl } from '../../shared/reader_study.js'
import LogReading from '~/components/log_reading'
import Page from '~/components/page'
import AppLayout, { SinglePaneReader } from '~/layouts/app'
import type { ReaderAtlasEntry } from '../../shared/study_atlas'
import { useStudy } from '~/hooks/use_study'
import PassageSearch, { type PassageBook } from '~/components/passage_search'
import ChapterMenu, { type ChapterTarget } from '~/components/chapter_menu'
import { chapterProgress, useChapterToasts } from '~/components/chapter_progress'

type Book = PassageBook & { testament: string }
type Props = (EsvChapter | (ReaderChapter & { studyEntries: ReaderAtlasEntry[] })) & {
  offlineFallback?: string
  unavailable?: { verse: number; endVerse: number }
  books: Book[]
  threads?: ReaderChapter['threads']
  threadVerse?: number
  studyEntries?: ReaderAtlasEntry[]
}

export default function Bible(props: Props) {
  const { books, selectedBook, chapter, translation, translationName } = props
  const { data, ready, error, lastVisit: last } = useStudy()
  const { url } = usePage()
  const singlePane = useContext(SinglePaneReader)
  const expandButton = useRef<HTMLButtonElement>(null)
  const [booksCollapsed, setBooksCollapsed] = useReaderState(
    'books-collapsed',
    typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches
  )
  const hasPassage = /[?&](book|reference|chapter|verse)=/.test(url)
  useEffect(() => {
    if (hasPassage) return
    if (!ready && !error) return
    const resume = resumeUrl(last)
    const destination =
      resume === '/bible' ? passageUrl(selectedBook.id, chapter, translation) : resume
    const params = new URL(destination, window.location.origin).searchParams
    const requestedTranslation = new URLSearchParams(url.split('?')[1]).get('translation')
    if (requestedTranslation) params.set('translation', requestedTranslation)
    if (
      destination === passageUrl(selectedBook.id, chapter, translation) &&
      (!requestedTranslation || requestedTranslation === translation)
    ) {
      router.replace({ url: '/bible?' + params, preserveState: true, preserveScroll: true })
      return
    }
    router.visit(`/bible?${params}`, { replace: true })
  }, [hasPassage, ready, error, last, selectedBook.id, chapter, translation, url])
  const [expanded, setExpanded] = useState(new Set<string>())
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
  const returnToVerse = useRef<ReturnType<typeof captureReadingPosition>>(undefined)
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
        list.closest('.bible-reader')?.scrollIntoView({ block: 'start' })
    }
  }
  useEffect(() => {
    if (!booksCollapsed) revealChapter()
  }, [booksCollapsed, selectedBook.id, chapter, hasPassage])
  const openChapter = () => {
    if (window.matchMedia('(max-width: 720px)').matches)
      returnToVerse.current = captureReadingPosition(reader.current)
    setBooksCollapsed(false)
    requestAnimationFrame(() => revealChapter(true))
  }
  const closeChapter = () => {
    setBooksCollapsed(true)
    const restore = returnToVerse.current
    returnToVerse.current = undefined
    requestAnimationFrame(() => {
      expandButton.current?.focus({ preventScroll: true })
      // The phone chapter list collapses by animating its grid row. Restore the
      // verse only once that row has stopped shifting the document.
      const panel = reader.current?.closest('.bible-reader')
      if (!restore || !panel) return
      void Promise.allSettled(panel.getAnimations().map((animation) => animation.finished)).then(
        () => {
          if (panel.getAttribute('data-books-collapsed') === 'true') restore()
        }
      )
    })
  }
  const showChapter = (verse?: number) => {
    returnToVerse.current = undefined
    if (window.matchMedia('(max-width: 720px)').matches) setBooksCollapsed(true)
    if (verse) return
    reader.current?.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
    if (window.matchMedia('(max-width: 720px)').matches) {
      reader.current?.scrollIntoView({ block: 'start' })
    }
  }

  if (!hasPassage) return <div className="app-launch" role="status" aria-label="Loading Bible" />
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

  const chapterButton = booksCollapsed && (
    <button
      type="button"
      ref={expandButton}
      className="bible-books__toggle"
      aria-label="Expand books panel"
      title={`Choose chapter · ${selectedBook.name} ${chapter}`}
      aria-expanded={false}
      aria-controls="bible-books-list"
      onClick={openChapter}
      onContextMenu={(event) => openMenu(event, selectedBook.id, chapter)}
    >
      <PanelLeftOpen size={18} aria-hidden="true" />
      <span className="books-current">
        {selectedBook.name} {chapter}
      </span>
    </button>
  )

  return (
    <Page title="Bible" hideTitle>
      <Head title={`${selectedBook.name} ${chapter} · Bible`} />
      {props.offlineFallback && (
        <p className="section__description" role="status">
          Showing KJV because {props.offlineFallback.toUpperCase()} is unavailable offline.{' '}
          <Link className="il" href="/downloads">
            View downloads
          </Link>
        </p>
      )}
      <div className="bible-reader" data-books-collapsed={booksCollapsed}>
        <nav
          className="bible-books"
          aria-label="Bible books and chapters"
          aria-hidden={booksCollapsed}
          inert={booksCollapsed}
        >
          <div className="bible-books__header">
            <button
              type="button"
              className="app-icon-button bible-books__toggle"
              aria-label="Collapse books panel"
              title="Collapse books panel"
              aria-expanded={true}
              aria-controls="bible-books-list"
              onClick={closeChapter}
            >
              <PanelLeftClose size={18} />
            </button>
            <div className="bible-books__search">
              <PassageSearch
                hideLabel
                books={books}
                translation={translation}
                threads={props.threads}
                onNavigate={showChapter}
              />
            </div>
          </div>
          {translation !== 'esv' && (
            <LogReading
              books={books}
              book={selectedBook.id}
              chapter={chapter}
              translation={translation}
            />
          )}
          <div className="bible-books__list" id="bible-books-list">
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
                      onToggle={(event) => {
                        if (book.id === selectedBook.id) return
                        const open = event.currentTarget.open
                        setExpanded((old) => {
                          if (old.has(book.id) === open) return old
                          const next = new Set(old)
                          if (open) next.add(book.id)
                          else next.delete(book.id)
                          return next
                        })
                      }}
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
                        {(book.id === selectedBook.id || expanded.has(book.id)) &&
                          Array.from({ length: book.chapterCount }, (_, index) => index + 1).map(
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
                                  data-read={
                                    progressEntry && (progressEntry.read ? 'true' : 'partial')
                                  }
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
          <EsvReader
            chapterButton={chapterButton}
            key={url}
            chapter={props}
            readerRef={reader}
            headingRef={heading}
          />
        ) : (
          <StudyReader
            singlePane={singlePane}
            onOpenBooks={() => {
              if (expandButton.current?.getClientRects().length) openChapter()
            }}
            chapterButton={chapterButton}
            key={`${selectedBook.id}:${chapter}:${translation}:${props.verse ?? ''}:${props.endVerse ?? ''}:${url.includes('plan=chronological')}`}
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
