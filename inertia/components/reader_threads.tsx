import AddToChain from '~/components/link_dialog'
import { crossLink } from '~/lib/study_links'
import { formatNumber } from '../../shared/format_number.js'
import { useReaderState } from '~/hooks/use_reader_workspace'
import { readingOrigin } from '~/hooks/use_reading_origin'
import { useEffect, useState } from 'react'
import { Link } from '@adonisjs/inertia/react'
import type { ReaderChapter } from './study_reader'
import { passageUrl } from '../../shared/reader_study.js'
import { bookColor } from '../../shared/reference_graph.js'
import type { ChapterThreads, ThreadDirection } from '../../shared/reader_threads.js'
import '../css/reader_threads.css'

function ThreadMap({ data, onVerse }: { data: ChapterThreads; onVerse: (verse: number) => void }) {
  const height = Math.max(792, data.nodes.length * 28)
  const y = (index: number, total: number) => 20 + ((index + 0.5) / total) * (height - 40)
  return (
    <details className="reader-threads-map">
      <summary>Chapter threads · {data.nodes.length} verses → 66 books</summary>
      <p>Select a verse to highlight its threads. Each line groups connections to one book.</p>
      <div className="reader-threads-map__scroll">
        <svg viewBox={`0 0 380 ${height}`} aria-label="Chapter connections to all 66 Bible books">
          {data.nodes.map((node, index) => (
            <g key={node.verse} opacity={node.verse === data.verse ? 0.85 : 0.1}>
              {node.targets.map((target) => (
                <path
                  key={target.book}
                  d={`M 38 ${y(index, data.nodes.length)} C 145 ${y(index, data.nodes.length)}, 145 ${y(target.book, 66)}, 258 ${y(target.book, 66)}`}
                  fill="none"
                  stroke={bookColor(target.book)}
                  strokeWidth={node.verse === data.verse ? 1.8 : 0.8}
                />
              ))}
            </g>
          ))}
          {data.books.map((book, index) => (
            <g key={book.id}>
              <title>{book.name}</title>
              <rect x={258} y={y(index, 66) - 4} width={6} height={8} fill={bookColor(index)} />
              <text x={270} y={y(index, 66) + 3} fontSize={10} fill="currentColor">
                {book.name}
              </text>
            </g>
          ))}
          {data.nodes.map((node, index) => (
            <g
              key={node.verse}
              role="button"
              tabIndex={0}
              aria-label={`Threads for verse ${node.verse}: ${formatNumber(node.total)} connections`}
              aria-pressed={node.verse === data.verse}
              className="reader-threads-map__verse"
              onClick={() => onVerse(node.verse)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onVerse(node.verse)
                }
              }}
            >
              <rect x={2} y={y(index, data.nodes.length) - 12} width={36} height={24} rx={5} />
              <text x={20} y={y(index, data.nodes.length) + 4} textAnchor="middle" fontSize={12}>
                {node.verse}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </details>
  )
}

export default function ReaderThreads({
  chapter,
  verse,
  direction,
  onVerse,
  onDirection,
}: {
  chapter: ReaderChapter
  verse: number
  direction: ThreadDirection
  onVerse: (verse: number) => void
  onDirection: (direction: ThreadDirection) => void
}) {
  const [votes, setVotes] = useReaderState('thread-votes', 'supported')
  const [pagination, setPagination] = useState({ verse, page: 1 })
  const page = pagination.verse === verse ? pagination.page : 1
  const setPage = (value: number) => setPagination({ verse, page: value })
  const [attempt, setAttempt] = useState(0)
  const [response, setResponse] = useState<{
    key: string
    data?: ChapterThreads
    error?: string
  } | null>(null)
  const params = new URLSearchParams({
    book: chapter.selectedBook.id,
    translation: chapter.translation,
    chapter: String(chapter.chapter),
    verse: String(verse),
    direction,
    votes,
    page: String(page),
  })
  const key = params.toString()
  const unsupported = verse > (chapter.canonicalVerseCount ?? Infinity)
  useEffect(() => {
    if (unsupported) return
    const controller = new AbortController()
    void fetch(`/bible/threads?${key}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (result) => {
        if (!result.ok) throw new Error('Could not load these threads. Please try again.')
        const data = (await result.json()) as ChapterThreads
        if (!controller.signal.aborted) setResponse({ key, data })
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setResponse({ key, error: error.message })
      })
    return () => controller.abort()
  }, [key, attempt, unsupported])
  const data = response?.key === key ? response.data : undefined
  const error = response?.key === key ? response.error : undefined
  // Keep the diagram mounted during verse selection to preserve focus and scroll.
  const previous = response?.data
  const mapData =
    !unsupported &&
    previous?.book === chapter.selectedBook.id &&
    previous.chapter === chapter.chapter &&
    previous.direction === direction &&
    previous.minVotes === (votes === 'all' ? null : 4)
      ? { ...previous, verse }
      : data
  const select = (number: number) => {
    setPage(1)
    onVerse(number)
  }
  const reference = `${chapter.selectedBook.name} ${chapter.chapter}:${verse}`
  const selectedText = chapter.verseDetails.find((item) => item.number === verse)?.text
  return (
    <div className="reader-threads">
      <div className="study-panel-heading">
        <h2>Cross-references</h2>
      </div>

      <div className="reader-threads-controls">
        <label>
          Verse
          <select
            aria-label="Thread verse"
            value={verse}
            onChange={(event) => select(Number(event.target.value))}
          >
            {!chapter.verseNumbers.includes(verse) && (
              <option value={verse}>{reference} · unavailable in this translation</option>
            )}
            {chapter.verseNumbers.map((number) => (
              <option key={number} value={number}>
                {chapter.selectedBook.name} {chapter.chapter}:{number}
              </option>
            ))}
          </select>
        </label>
        <label>
          Connections
          <select
            aria-label="Thread direction"
            value={direction}
            onChange={(event) => {
              setPage(1)
              onDirection(event.target.value as ThreadDirection)
            }}
          >
            <option value="outgoing">Outgoing</option>
            <option value="incoming">Incoming</option>
            <option value="both">Both directions</option>
          </select>
        </label>
        <label>
          Community votes
          <select
            value={votes}
            onChange={(event) => {
              setPage(1)
              setVotes(event.target.value)
            }}
          >
            <option value="supported">4 or more votes</option>
            <option value="all">All connections</option>
          </select>
        </label>
      </div>
      <div className="reader-threads-title">
        <h3>{reference}</h3>
        {!unsupported &&
          ['cross', 'graph'].map((view) => (
            <Link
              key={view}
              className="il"
              href={`/cross-references?${new URLSearchParams({
                view,
                verse: reference,
                direction,
                votes,
                from: readingOrigin({
                  book: chapter.selectedBook.id,
                  chapter: chapter.chapter,
                  translation: chapter.translation,
                  verse,
                  endVerse: chapter.verse === verse ? chapter.endVerse : undefined,
                }),
              })}`}
            >
              Show in {view === 'graph' ? 'Graph' : 'List'}
            </Link>
          ))}
      </div>
      <blockquote>
        {selectedText ?? 'This verse is not present in the selected translation.'}
      </blockquote>
      <p className="reader-threads-muted">{chapter.translationName}</p>
      {mapData && <ThreadMap data={mapData} onVerse={select} />}
      {unsupported && (
        <p role="status">
          Cross-references use KJV verse numbering. Cross-references are not available for this
          verse number in this edition.
        </p>
      )}
      {!unsupported && !data && !error && <p role="status">Loading threads…</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button
            onClick={() => {
              setResponse(null)
              setAttempt((value) => value + 1)
            }}
          >
            Retry threads
          </button>
        </div>
      )}
      {data && (
        <>
          <p role="status">
            {formatNumber(data.total)} {data.total === 1 ? 'connection' : 'connections'} ·{' '}
            {direction === 'outgoing'
              ? 'Points to'
              : direction === 'incoming'
                ? 'Pointed to by'
                : 'Both directions'}
          </p>
          {data.total === 0 && (
            <p>
              No connections for this verse with these filters. Try all connections or another
              direction.
            </p>
          )}
          <ol className="reader-threads-passages" aria-label="Connected passages">
            {data.passages.map((passage) => (
              <li key={passage.key}>
                <div className="reader-threads-passage-heading">
                  <h4>{passage.reference}</h4>
                  <span>
                    {passage.direction === 'outgoing' ? '→ Outgoing' : '← Incoming'} ·{' '}
                    {formatNumber(passage.votes)} votes
                    {passage.fallback && ' · KJV fallback'}
                  </span>
                </div>
                <p>
                  {passage.text}
                  {passage.verseCount > 3 ? ' …' : ''}
                </p>
                <AddToChain
                  target={crossLink(reference, passage.reference, passage.direction, passage.text, {
                    direction,
                    votes,
                    page: data.page,
                    translation: passage.fallback ? 'kjv' : chapter.translation,
                  })}
                />
                {passage.chapters.map((target) => (
                  <Link
                    key={target.label}
                    className="il"
                    href={`${passageUrl(target.book, target.chapter, passage.fallback ? 'kjv' : chapter.translation)}&threads=${direction}&threadVerse=${target.verse}`}
                  >
                    Read {target.label}
                  </Link>
                ))}
              </li>
            ))}
          </ol>
          {data.totalPages > 1 && (
            <nav className="reader-threads-pagination" aria-label="Thread pages">
              <button disabled={data.page === 1} onClick={() => setPage(data.page - 1)}>
                Previous connections
              </button>
              <span>
                {formatNumber(data.page)} / {formatNumber(data.totalPages)}
              </span>
              <button
                disabled={data.page === data.totalPages}
                onClick={() => setPage(data.page + 1)}
              >
                Next connections
              </button>
            </nav>
          )}
        </>
      )}
      <p className="reader-threads-credit">
        Threads inspired by{' '}
        <a href="https://github.com/trekhleb/bible-cross-references">
          trekhleb/bible-cross-references
        </a>
        . Cross-references:{' '}
        <a href="https://www.openbible.info/labs/cross-references/">OpenBible.info</a>,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Votes rank community
        suggestions.
      </p>
    </div>
  )
}
