import { formatNumber } from '../../shared/format_number.js'
import type { ThreadFilters } from '../../shared/reader_threads.js'
import { useOriginParams } from '~/hooks/use_reading_origin'
import { useMemo, useState } from 'react'
import { Link } from '@adonisjs/inertia/react'
import {
  bookColor,
  expandGraphBook,
  type GraphBook,
  type GraphEdge,
  type GraphNode,
} from '../../shared/reference_graph.js'

const width = 1188
const columns = 22
const rowHeight = 58
const nodeSize = 42
const position = (index: number, top: number) => ({
  x: ((index % columns) + 0.5) * (width / columns),
  y: top + Math.floor(index / columns) * rowHeight,
})

type ActiveNode = { kind: 'chapter' | 'verse'; index: number }

export default function ReferenceGraphExpansion({
  filters,
  books,
  book,
  edges,
  selectedChapter,
  sourceId,
  onVerse,
}: {
  filters?: ThreadFilters
  books: GraphBook[]
  book: GraphBook
  edges: readonly GraphEdge[]
  selectedChapter: number | null
  sourceId: number | null
  onVerse: (reference: string) => void
}) {
  const { chapters, verses } = useMemo(
    () => expandGraphBook(books, book, edges, selectedChapter),
    [books, book, edges, selectedChapter]
  )
  const [hovered, setHovered] = useState<ActiveNode | null>(null)
  const [focused, setFocused] = useState<ActiveNode | null>(null)
  const active = hovered ?? focused
  const chapterTop = 180
  const chapterBottom = chapterTop + Math.ceil(chapters.length / columns) * rowHeight
  const verseTop = chapterBottom + 180
  const height = selectedChapter
    ? verseTop + Math.ceil(verses.length / columns) * rowHeight
    : chapterBottom
  const selectedVerse =
    sourceId !== null && selectedChapter ? sourceId - book.chapterStarts[selectedChapter - 1] : null
  const emphasis: ActiveNode | null =
    active ?? (selectedVerse !== null ? { kind: 'verse', index: selectedVerse } : null)
  const activeNode = emphasis
    ? (emphasis.kind === 'chapter' ? chapters : verses)[emphasis.index]
    : null
  const origin = useOriginParams()
  const href = (chapter?: number, verse?: number) => {
    const params = new URLSearchParams({ ...origin, ...filters, view: 'graph', book: book.id })
    if (chapter) params.set('chapter', String(chapter))
    if (verse) params.set('verse', `${book.name} ${chapter}:${verse}`)
    return `/cross-references?${params}`
  }
  const connectionPaths = (nodes: GraphNode[], kind: ActiveNode['kind'], top: number) =>
    nodes.map((node, index) => {
      const { x, y } = position(index, top)
      const highlighted = emphasis?.kind === kind && emphasis.index === index
      return (
        <g
          key={index}
          data-source={`${kind}-${node.number}`}
          data-highlighted={highlighted || undefined}
          opacity={
            emphasis
              ? highlighted
                ? 0.85
                : 0.025
              : kind === 'chapter' && selectedChapter
                ? 0.07
                : 0.24
          }
        >
          {[...node.targets].map(([target, count]) => {
            const targetX = ((target + 0.5) / books.length) * width
            return (
              <path
                key={target}
                data-target={books[target].id}
                data-count={count}
                d={`M ${x} ${y} C ${x} ${y - 90}, ${targetX} 80, ${targetX} 0`}
                stroke={bookColor(target)}
                strokeWidth={highlighted ? 1.5 + Math.min(3, Math.log2(count + 1) / 2) : 1}
                vectorEffect="non-scaling-stroke"
              />
            )
          })}
        </g>
      )
    })
  const nodeLinks = (nodes: GraphNode[], kind: ActiveNode['kind'], top: number) => (
    <nav
      style={{
        position: 'absolute',
        top,
        width: '100%',
        height: Math.ceil(nodes.length / columns) * rowHeight,
      }}
      aria-label={
        kind === 'chapter' ? `${book.name} chapters` : `${book.name} ${selectedChapter} verses`
      }
    >
      {nodes.map((node, index) => {
        const { x, y } = position(index, top)
        const selected =
          kind === 'chapter' ? selectedChapter === node.number : selectedVerse === index
        const reference =
          kind === 'chapter'
            ? `${book.name} chapter ${node.number}`
            : `${book.name} ${selectedChapter}:${node.number}`
        return (
          <Link
            key={index}
            className="reference-graph__node"
            style={{
              left: `${(x / width) * 100}%`,
              top: y - top,
              width: nodeSize,
              height: nodeSize,
            }}
            href={kind === 'chapter' ? href(node.number) : href(selectedChapter!, node.number)}
            preserveScroll
            aria-label={reference}
            aria-current={selected ? 'page' : undefined}
            aria-expanded={kind === 'chapter' ? selected : undefined}
            aria-controls={kind === 'chapter' && selected ? 'graph-verses' : undefined}
            data-empty={node.total === 0 || undefined}
            onMouseEnter={() => setHovered({ kind, index })}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setFocused({ kind, index })}
            onBlur={() => setFocused(null)}
            onClick={() => {
              if (kind === 'verse') onVerse(reference)
            }}
          >
            {node.number}
          </Link>
        )
      })}
    </nav>
  )

  return (
    <div
      className="reference-graph__expansion"
      style={{ height }}
      aria-label={`${book.name} expanded graph`}
    >
      <svg
        className="reference-graph__connections"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {connectionPaths(chapters, 'chapter', chapterTop)}
        {selectedChapter && connectionPaths(verses, 'verse', verseTop)}
        {books.map((target, index) => (
          <circle
            key={target.id}
            cx={((index + 0.5) / books.length) * width}
            cy={3}
            r={activeNode?.targets.has(index) ? 4 : 2}
            fill={bookColor(index)}
            opacity={!activeNode || activeNode.targets.has(index) ? 1 : 0.12}
          />
        ))}
        <path
          className="reference-graph__branch"
          d={`M ${((books.indexOf(book) + 0.5) / books.length) * width} 0 V 50 Q ${((books.indexOf(book) + 0.5) / books.length) * width} 70 594 70 V 90`}
        />
        {selectedChapter &&
          (() => {
            const parent = position(selectedChapter - 1, chapterTop)
            return (
              <path
                className="reference-graph__branch"
                d={`M ${parent.x} ${parent.y + nodeSize} V ${chapterBottom + 40} Q ${parent.x} ${chapterBottom + 60} 594 ${chapterBottom + 60} V ${chapterBottom + 90}`}
              />
            )
          })()}
      </svg>
      <header className="reference-graph__level" style={{ top: 90 }}>
        <h3>{book.name} · Chapters</h3>
        <Link className="il" href={href()} preserveScroll>
          All chapters
        </Link>
        <p>
          Choose a chapter to expand its verses. Lines connect each chapter to the books it
          references.
        </p>
      </header>
      {nodeLinks(chapters, 'chapter', chapterTop)}
      {selectedChapter && (
        <>
          <header
            id="graph-verses"
            className="reference-graph__level"
            style={{ top: chapterBottom + 90 }}
          >
            <h3>
              {book.name} {selectedChapter} · Verses
            </h3>
            <Link className="il" href={href(selectedChapter)} preserveScroll>
              All verses
            </Link>
            <p>
              Choose a verse to read its references. Follow its colored lines up to the Bible books.
            </p>
          </header>
          {nodeLinks(verses, 'verse', verseTop)}
        </>
      )}
      <p className="sr-only" role="status">
        {activeNode
          ? `${book.name} ${emphasis!.kind === 'chapter' ? activeNode.number : `${selectedChapter}:${activeNode.number}`} · ${formatNumber(activeNode.total)} references to ${activeNode.targets.size} books${activeNode.targets.size ? `: ${[...activeNode.targets.keys()].map((index) => books[index].name).join(', ')}` : ''}`
          : ''}
      </p>
    </div>
  )
}
