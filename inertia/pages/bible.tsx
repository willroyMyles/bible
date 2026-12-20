import { useEffect, useRef } from 'react'
import { router, usePage } from '@inertiajs/react'
import { readReaderState, useReaderState } from '~/hooks/use_reader_workspace'
import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import StudyReader, { type ReaderChapter } from '~/components/study_reader'
import { passageUrl } from '../../shared/reader_study.js'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import type { ReaderAtlasEntry } from '../../shared/study_atlas'
import { useStudy } from '~/hooks/use_study'
import PassageSearch from '~/components/passage_search'

type Book = {
  id: string
  name: string
  testament: string
  chapterCount: number
  chapterVerseCounts: number[]
  chapterVerseNumbers?: Record<number, number[]>
}
type Props = ReaderChapter & {
  books: Book[]
  studyEntries: ReaderAtlasEntry[]
}

export default function Bible(props: Props) {
  const { books, selectedBook, chapter, translation, translationName, studyEntries } = props
  const { data, ready, error } = useStudy()
  const { url } = usePage()
  const [booksCollapsed, setBooksCollapsed] = useReaderState('books-collapsed', false)
  const hasPassage = /[?&](book|reference|chapter|verse)=/.test(url)
  useEffect(() => {
    if (hasPassage) return
    if (!ready && !error) return
    const last = data.history[0]
    const saved = readReaderState<string | null>('last-passage', null)
    const destination = saved?.startsWith('/bible?')
      ? saved
      : last
        ? passageUrl(last.book, last.chapter, last.translation)
        : passageUrl(selectedBook.id, chapter, translation)
    const params = new URLSearchParams(destination.split('?')[1])
    const requestedTranslation = new URLSearchParams(url.split('?')[1]).get('translation')
    if (requestedTranslation) params.set('translation', requestedTranslation)
    router.visit(`/bible?${params}`, { replace: true })
  }, [hasPassage, ready, error, data.history, selectedBook.id, chapter, translation, url])
  const readChapters = new Set(
    data.history
      .filter((visit) => {
        const count = books.find((book) => book.id === visit.book)?.chapterVerseCounts[
          visit.chapter - 1
        ]
        return visit.translation === translation && count && new Set(visit.completed).size === count
      })
      .map((visit) => `${visit.book}:${visit.chapter}`)
  )
  const reader = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const showChapter = () => {
    reader.current?.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
    if (window.matchMedia('(max-width: 720px)').matches) {
      reader.current?.scrollIntoView({ block: 'start' })
    }
  }

  if (!hasPassage) return null

  return (
    <Page title="Bible" description="Choose a book, open a chapter, and read.">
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
              onClick={() => setBooksCollapsed(!booksCollapsed)}
            >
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
                          (number) => (
                            <Link
                              key={number}
                              href={
                                passageUrl(book.id, number, translation) +
                                (props.threads ? `&threads=${props.threads}` : '')
                              }
                              aria-label={`${book.name} ${number}`}
                              data-read={readChapters.has(`${book.id}:${number}`) || undefined}
                              title={readChapters.has(`${book.id}:${number}`) ? 'Read' : undefined}
                              aria-current={
                                book.id === selectedBook.id && chapter === number
                                  ? 'page'
                                  : undefined
                              }
                              preserveState
                              preserveScroll
                              onSuccess={showChapter}
                            >
                              {number}
                            </Link>
                          )
                        )}
                      </div>
                    </details>
                  ))}
              </section>
            ))}
          </div>
        </nav>

        <StudyReader
          key={`${selectedBook.id}:${chapter}:${translation}:${props.verse ?? ''}`}
          chapter={props}
          studyEntries={studyEntries}
          readerRef={reader}
          headingRef={heading}
        />
      </div>
    </Page>
  )
}

Bible.layout = [AppLayout]
