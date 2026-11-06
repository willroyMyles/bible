import { useRef } from 'react'
import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ArrowLeft, ArrowRight, ChevronRight } from 'lucide-react'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'

type Book = { id: string; name: string; testament: string; chapterCount: number }
type ChapterLink = { label: string; href: string } | null
type Props = {
  books: Book[]
  selectedBook: Book
  chapter: number
  verses: string[]
  previous: ChapterLink
  next: ChapterLink
  verse?: number
  endVerse?: number
}

export default function Bible({
  books,
  selectedBook,
  chapter,
  verses,
  previous,
  next,
  verse,
  endVerse,
}: Props) {
  const reader = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const showChapter = () => {
    reader.current?.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
    if (window.matchMedia('(max-width: 720px)').matches) {
      reader.current?.scrollIntoView({ block: 'start' })
    }
  }

  return (
    <Page title="Bible" description="Choose a book, open a chapter, and read.">
      <Head title={`${selectedBook.name} ${chapter} · Bible`} />
      <div className="bible-reader">
        <nav className="bible-books" aria-label="Bible books and chapters">
          <div className="bible-books__header">
            <h2>Books of the Bible</h2>
            <span>66 books · King James Version</span>
          </div>
          <div className="bible-books__list">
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
                              href={`/bible?book=${book.id}&chapter=${number}`}
                              aria-label={`${book.name} ${number}`}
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

        <article className="bible-reading" ref={reader} aria-labelledby="chapter-title">
          <div className="bible-reading__content">
            <header className="bible-reading__header">
              <p className="tag">{selectedBook.testament} · KJV</p>
              <h2 id="chapter-title" ref={heading} tabIndex={-1}>
                {selectedBook.name} {chapter}
              </h2>
              <p>
                Chapter {chapter} of {selectedBook.chapterCount} · {verses.length} verses
              </p>
            </header>
            <div className="bible-verses">
              {verses.map((text, index) => (
                <p
                  key={`${selectedBook.id}-${chapter}-${index}`}
                  id={`verse-${index + 1}`}
                  className={
                    verse && index + 1 >= verse && index + 1 <= (endVerse ?? verse)
                      ? 'bible-verse--highlighted'
                      : undefined
                  }
                >
                  <sup aria-label={`Verse ${index + 1}`}>{index + 1}</sup>
                  {text}
                </p>
              ))}
            </div>
            <nav className="bible-reading__pagination" aria-label="Chapter navigation">
              {previous ? (
                <Link
                  href={previous.href}
                  preserveState
                  preserveScroll
                  onSuccess={showChapter}
                  aria-label={`Previous chapter: ${previous.label}`}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  <span>
                    <small>Previous chapter</small>
                    {previous.label}
                  </span>
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link
                  href={next.href}
                  preserveState
                  preserveScroll
                  onSuccess={showChapter}
                  aria-label={`Next chapter: ${next.label}`}
                >
                  <span>
                    <small>Next chapter</small>
                    {next.label}
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : (
                <span />
              )}
            </nav>
            <p className="bible-reading__source">
              King James Version · Text from{' '}
              <a
                className="il"
                href="https://github.com/aruljohn/Bible-kjv"
                target="_blank"
                rel="noreferrer"
              >
                Bible KJV
              </a>
            </p>
          </div>
        </article>
      </div>
    </Page>
  )
}

Bible.layout = [AppLayout]
