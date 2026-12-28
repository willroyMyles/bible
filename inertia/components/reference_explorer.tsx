import { formatNumber } from '../../shared/format_number.js'
import type { ThreadFilters } from '../../shared/reader_threads.js'
import { useOriginParams } from '~/hooks/use_reading_origin'
import { Link } from '@adonisjs/inertia/react'
import type { browseReferenceSelection } from '../../app/services/bible_cross_references.js'
import ReferenceBookPreview from './reference_book_preview'

type Selection = ReturnType<typeof browseReferenceSelection>
export default function ReferenceExplorer({
  filters,
  selection,
  query,
  view,
  onPreview,
  onVerse,
  showBooks = false,
  showHierarchy = true,
}: {
  filters?: ThreadFilters
  selection: Selection
  query: string
  view: 'cross' | 'graph'
  onPreview: (reference: string) => void
  onVerse: (reference: string) => void
  showBooks?: boolean
  showHierarchy?: boolean
}) {
  const origin = useOriginParams()
  const { books, selectedBook, selectedChapter, chapterVerses, connectedBooks } = selection
  const book = books.find((entry) => entry.id === selectedBook)
  const href = (bookId: string, chapter?: number, verse?: number) => {
    const params = new URLSearchParams({ ...origin, ...filters, view, book: bookId })
    if (chapter) params.set('chapter', String(chapter))
    if (verse) params.set('verse', `${book!.name} ${chapter}:${verse}`)
    return `/cross-references?${params}`
  }
  if (!book && !showBooks) return null
  return (
    <section className="reference-explorer" aria-label="Browse cross references">
      {showBooks && (
        <details
          open={!book && !window.matchMedia('(max-width:720px)').matches}
          className="reference-explorer__books"
        >
          <summary>{book ? `Source book · ${book.name}` : 'Choose a book'}</summary>
          <nav className="reference-explorer__choices" aria-label="Source books">
            {books.map((entry) => (
              <Link
                key={entry.id}
                href={href(entry.id)}
                preserveScroll
                aria-current={entry.id === selectedBook ? 'page' : undefined}
              >
                {entry.name}
              </Link>
            ))}
          </nav>
        </details>
      )}
      {book && (
        <>
          {showHierarchy && (
            <>
              <div className="reference-explorer__heading">
                <h3>{book.name} · Chapters</h3>
                <Link className="il" href={href(book.id)} preserveScroll>
                  All chapters
                </Link>
              </div>
              <nav className="reference-explorer__numbers" aria-label={`${book.name} chapters`}>
                {Array.from({ length: book.chapterCount }, (_, index) => (
                  <Link
                    key={index}
                    href={href(book.id, index + 1)}
                    preserveScroll
                    aria-label={`${book.name} chapter ${index + 1}`}
                    aria-current={selectedChapter === index + 1 ? 'page' : undefined}
                  >
                    {index + 1}
                  </Link>
                ))}
              </nav>
              {selectedChapter && (
                <>
                  <div className="reference-explorer__heading">
                    <h3>
                      {book.name} {selectedChapter} · Verses
                    </h3>
                    <Link className="il" href={href(book.id, selectedChapter)} preserveScroll>
                      All verses
                    </Link>
                  </div>
                  <nav
                    className="reference-explorer__numbers"
                    aria-label={`${book.name} ${selectedChapter} verses`}
                  >
                    {chapterVerses.map((text, index) => {
                      const reference = `${book.name} ${selectedChapter}:${index + 1}`
                      return (
                        <Link
                          key={index}
                          href={href(book.id, selectedChapter, index + 1)}
                          preserveScroll
                          title={text}
                          aria-label={reference}
                          aria-current={query === reference ? 'page' : undefined}
                          onClick={() => onVerse(reference)}
                        >
                          {index + 1}
                        </Link>
                      )
                    })}
                  </nav>
                </>
              )}
            </>
          )}
          <div className="reference-explorer__heading">
            <h3>Referenced books</h3>
            <span className="names-meta">
              From {query || `${book.name}${selectedChapter ? ` ${selectedChapter}` : ''}`}
            </span>
          </div>
          <p className="names-meta">
            {view === 'graph' ? 'Select' : 'Hover or select'} a referenced book, then choose a
            reference to read its verses.
          </p>
          <div className="reference-explorer__choices" aria-label="Referenced books">
            {connectedBooks.map((target) => (
              <ReferenceBookPreview
                key={`${query}-${selectedBook}-${selectedChapter}-${target.id}-${filters?.direction}-${filters?.votes}`}
                book={target}
                scope={{ query, selectedBook, selectedChapter, filters }}
                onPreview={onPreview}
                openOnHover={view !== 'graph'}
                className="reference-explorer__target"
              >
                {target.name} <span className="names-meta">{formatNumber(target.count)}</span>
              </ReferenceBookPreview>
            ))}
            {!connectedBooks.length && (
              <p className="names-meta" role="status">
                No cross-references in this dataset for this selection.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  )
}
