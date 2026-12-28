import { formatNumber } from '../../shared/format_number.js'
import { useOriginParams } from '~/hooks/use_reading_origin'
import { useEffect, useMemo, useState } from 'react'
import { router } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ArrowRight, Search } from 'lucide-react'
import type { browseReferenceGraph } from '../../app/services/bible_cross_references.js'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import ReferenceTabs from '~/components/reference_tabs'
import { directedEdges, type VotedEdge } from '../../shared/reader_threads.js'
import ReferenceArcGraph from '~/components/reference_arc_graph'
import ReferenceModal, { referenceHref } from '~/components/reference_modal'
import useReferenceHistory from '~/hooks/use_reference_history'
import ReferenceExplorer from '~/components/reference_explorer'

type Props = ReturnType<typeof browseReferenceGraph>
let cachedEdges: VotedEdge[] | null = null

export default function ReferenceGraph({
  books,
  filters,
  selectedBook,
  sourceId,
  source,
  query,
  error,
  totalConnections,
  passages,
  total,
  page,
  totalPages,
  selectedChapter,
  chapterVerses,
  connectedBooks,
}: Props) {
  const [edges, setEdges] = useState<VotedEdge[] | null>(cachedEdges)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [preview, setPreview] = useState<string | null>(null)
  const { remember } = useReferenceHistory()
  const book = books.find((entry) => entry.id === selectedBook)
  const origin = useOriginParams()
  const params = { ...origin, ...filters, view: 'graph' }
  const description = filters.direction === 'both' ? 'in both directions' : filters.direction
  const threshold = filters.votes === 'supported' ? '4 or more votes' : 'All votes'
  const href = (verse: string, nextPage = 1) =>
    `/cross-references?${new URLSearchParams({ ...params, verse, page: String(nextPage) })}`

  useEffect(() => {
    if (cachedEdges) return
    const controller = new AbortController()
    fetch('/cross-references/graph-data', { signal: controller.signal, cache: 'no-cache' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load graph')
        const data: VotedEdge[] = await response.json()
        if (!controller.signal.aborted) {
          cachedEdges = data
          setEdges(data)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true)
      })
    return () => controller.abort()
  }, [attempt])

  const bookEdges = useMemo(() => {
    if (!edges || error) return []
    return book ? directedEdges(edges, book.start, book.end, filters) : edges
  }, [edges, error, book, filters])

  const visibleEdges = useMemo(() => {
    if (!edges || error) return []
    if (sourceId !== null) return bookEdges.filter(([from]) => from === sourceId)
    if (book) {
      const start = selectedChapter ? book.chapterStarts[selectedChapter - 1] : book.start
      const end = selectedChapter ? (book.chapterStarts[selectedChapter] ?? book.end) : book.end
      return bookEdges.filter(([from]) => from >= start && from < end)
    }
    return edges
  }, [edges, bookEdges, sourceId, book, selectedChapter, error])

  const selectBook = (id: string) => {
    router.get(
      '/cross-references',
      { ...origin, view: 'graph', ...(id ? { book: id, ...filters } : {}) },
      { preserveScroll: true }
    )
  }
  const openPassage = (reference: string, label: string) => (
    <a
      className="il"
      href={referenceHref(reference)}
      aria-haspopup="dialog"
      onClick={(event) => {
        remember(reference, 'passage')
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        setPreview(reference)
      }}
    >
      {label}
    </a>
  )

  return (
    <Page
      title="Cross References"
      description="See how Scripture connects. Start with a verse and follow its connections through the Bible."
    >
      <ReferenceTabs
        view="graph"
        filters={filters}
        query={query}
        selectedBook={selectedBook}
        selectedChapter={selectedChapter}
      />
      <section className="reference-atlas" aria-labelledby="graph-title">
        <header className="reference-atlas__header">
          <div>
            <p className="tag">Scripture, connected</p>
            <h2 id="graph-title">
              {source?.reference ??
                (book
                  ? `${book.name}${selectedChapter ? ` ${selectedChapter}` : ''}`
                  : 'One Bible. Thousands of connections.')}
            </h2>
            <p className="names-meta">
              {source
                ? `${formatNumber(total)} verse references · ${description} · ${threshold}`
                : book
                  ? `References · ${description} · ${threshold} · ${book.name}${selectedChapter ? ` ${selectedChapter}` : ''}`
                  : `${formatNumber(totalConnections)} cross-references · 66 books · KJV`}
            </p>
          </div>
          {(book || error) && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => selectBook('')}
            >
              Show all Scripture
            </button>
          )}
        </header>
        <div className="reference-atlas__controls">
          <label className="reference-atlas__book">
            <span>Source book</span>
            <select value={selectedBook} onChange={(event) => selectBook(event.target.value)}>
              <option value="">All 66 books</option>
              {books.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
          <form
            role="search"
            className="reference-search"
            onSubmit={(event) => {
              event.preventDefault()
              const data = new FormData(event.currentTarget)
              router.get(
                '/cross-references',
                { ...params, verse: String(data.get('verse') ?? '') },
                {
                  preserveScroll: true,
                  onSuccess: (result) => {
                    const selected = (result.props as unknown as Props).source
                    if (selected) remember(selected.reference, 'connections')
                  },
                }
              )
            }}
          >
            <label className="names-search__field">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Bible verse</span>
              <input
                key={`${query}-${selectedBook}`}
                type="search"
                name="verse"
                defaultValue={query}
                placeholder={book ? `${book.name} 1:1` : 'Find a verse, e.g. John 3:16'}
                required
                maxLength={100}
                aria-invalid={!!error}
                aria-describedby={error ? 'graph-error' : undefined}
              />
            </label>
            <button type="submit" className="btn btn--primary btn--sm">
              Map verse
            </button>
          </form>
        </div>
        {error && (
          <p className="reference-atlas__message" id="graph-error" role="alert">
            {error}
          </p>
        )}
        {loadError ? (
          <div className="reference-atlas__loading" role="alert">
            <p>We couldn’t load the connections.</p>
            <button
              className="btn btn--secondary"
              onClick={() => {
                setLoadError(false)
                setAttempt((value) => value + 1)
              }}
            >
              Try again
            </button>
          </div>
        ) : edges ? (
          <ReferenceArcGraph
            key={`${query}-${selectedBook}-${selectedChapter}`}
            books={books}
            edges={visibleEdges}
            allEdges={bookEdges}
            sourceId={sourceId}
            onVerse={(reference) => remember(reference, 'connections')}
            filters={filters}
            selectedBook={selectedBook}
            focused={sourceId !== null}
            onSelectBook={selectBook}
            selectedChapter={selectedChapter}
          />
        ) : (
          <div className="reference-atlas__loading" role="status">
            Loading verse connections…
          </div>
        )}
        {edges && !visibleEdges.length && !error && (
          <p className="reference-atlas__message" role="status">
            No cross-references in this dataset for{' '}
            {source?.reference ?? book?.name ?? 'this selection'}. Try another verse.
          </p>
        )}
      </section>

      <ReferenceExplorer
        selection={{ books, selectedBook, selectedChapter, chapterVerses, connectedBooks }}
        query={query}
        view="graph"
        filters={filters}
        showHierarchy={false}
        onVerse={(reference) => remember(reference, 'connections')}
        onPreview={(reference) => {
          remember(reference, 'passage')
          setPreview(reference)
        }}
      />

      {source ? (
        <section className="reference-graph-detail" aria-labelledby="graph-verse-title">
          <header>
            <p className="tag">Starting verse · KJV</p>
            <h2 id="graph-verse-title">{source.reference}</h2>
            <blockquote className="cross-reference-source">{source.text}</blockquote>
            {openPassage(source.reference, 'Read this chapter')}
          </header>
          <div>
            <h3>
              Connected passages <span className="names-meta">({formatNumber(total)})</span>
            </h3>
            <p className="names-meta">Select a passage to read it, or follow its connections.</p>
            <div className="reference-graph-detail__passages">
              {passages.map((passage, index) => (
                <article key={`${passage.reference}-${index}`} aria-label={passage.reference}>
                  <div>
                    <h4>
                      {passage.chapters.length === 1
                        ? openPassage(passage.chapters[0].reference, passage.reference)
                        : passage.reference}
                    </h4>
                    {passage.chapters.length > 1 && (
                      <div className="reference-related">
                        {passage.chapters.map((chapter) => (
                          <span key={chapter.reference}>
                            {openPassage(chapter.reference, chapter.label)}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="names-meta">
                      {passage.testament} · {passage.direction} · {formatNumber(passage.votes)}{' '}
                      votes
                      {passage.verseCount > 1
                        ? ` · ${formatNumber(passage.verseCount)} verses`
                        : ''}
                    </p>
                  </div>
                  <Link
                    className="btn btn--ghost btn--sm"
                    href={href(passage.firstReference)}
                    onClick={() => remember(passage.firstReference, 'connections')}
                    aria-label={`Map connections from ${passage.firstReference}`}
                  >
                    Map <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
            {!total && (
              <p className="names-meta">
                This collection does not list a connection for every verse.
              </p>
            )}
            {totalPages > 1 && (
              <nav className="cross-reference-pagination" aria-label="Connection pages">
                {page > 1 ? (
                  <Link
                    className="btn btn--secondary btn--sm"
                    href={href(query, page - 1)}
                    preserveScroll
                  >
                    Previous
                  </Link>
                ) : (
                  <span />
                )}
                <span className="names-meta">
                  Page {formatNumber(page)} of {formatNumber(totalPages)}
                </span>
                {page < totalPages ? (
                  <Link
                    className="btn btn--secondary btn--sm"
                    href={href(query, page + 1)}
                    preserveScroll
                  >
                    Next
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </div>
        </section>
      ) : (
        <p className="reference-graph-guide">
          Choose a book to expand its chapters beneath the graph, then choose a chapter to expand
          its verses. Trace their lines back to the books they reference.
        </p>
      )}
      <p className="reference-note">
        Cross-reference data from{' '}
        <a
          className="il"
          href="https://www.openbible.info/labs/cross-references/"
          target="_blank"
          rel="noreferrer"
        >
          OpenBible.info
        </a>
        , via{' '}
        <a
          className="il"
          href="https://github.com/trekhleb/bible-cross-references"
          target="_blank"
          rel="noreferrer"
        >
          trekhleb/bible-cross-references
        </a>{' '}
        ·{' '}
        <a
          className="il"
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 4.0
        </a>
        . Connections include quotations, shared language, and related themes. Verse text is KJV.
      </p>
      {preview && (
        <ReferenceModal key={preview} reference={preview} onClose={() => setPreview(null)} />
      )}
    </Page>
  )
}

ReferenceGraph.layout = [AppLayout]
