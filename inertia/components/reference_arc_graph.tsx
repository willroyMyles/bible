import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { graphBooks } from '../../app/services/bible_cross_references.js'
import ReferenceBookPreview, { type ReferenceScope } from './reference_book_preview'

export type GraphEdge = readonly [source: number, start: number, end: number]
type Book = (typeof graphBooks)[number]

export function bookColor(index: number) {
  return `hsl(${Math.round(25 + (index / 65) * 265)} 48% 52%)`
}

export default function ReferenceArcGraph({
  books,
  edges,
  selectedBook,
  focused,
  onSelectBook,
  scope,
  onPreview,
}: {
  books: Book[]
  edges: readonly GraphEdge[]
  selectedBook: string
  focused: boolean
  onSelectBook: (id: string) => void
  scope: ReferenceScope
  onPreview: (reference: string) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [drawing, setDrawing] = useState(true)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    const element = canvas.current!
    const context = element.getContext('2d')
    if (!context) {
      setUnavailable(true)
      return
    }
    let frame = 0
    function draw() {
      cancelAnimationFrame(frame)
      setDrawing(true)
      const width = element.clientWidth
      const height = element.clientHeight
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      element.width = width * ratio
      element.height = height * ratio
      const ctx = context!
      ctx.scale(ratio, ratio)
      const positions = new Float32Array(books.at(-1)!.end)
      const colors: string[] = []
      const bookIndices = new Uint8Array(positions.length)
      const column = width / books.length
      books.forEach((book, index) => {
        colors.push(bookColor(index))
        for (let verse = book.start; verse < book.end; verse++) {
          // Equal book columns keep short books legible; verses retain their order within each.
          positions[verse] =
            column * (index + 0.12 + (0.76 * (verse - book.start)) / (book.end - book.start))
          bookIndices[verse] = index
        }
      })
      ctx.lineWidth = focused ? 1.15 : 0.6
      ctx.globalAlpha = focused ? 0.65 : selectedBook ? 0.18 : 0.16
      let cursor = 0
      function batch() {
        const until = Math.min(cursor + 1800, edges.length)
        for (; cursor < until; cursor++) {
          const [source, target] = edges[cursor]
          const x1 = positions[source]
          const x2 = positions[target]
          const baseline = height - 3
          const rise = Math.max(9, Math.sqrt(Math.abs(x2 - x1) / width) * (height - 24))
          ctx.strokeStyle = colors[bookIndices[source]]
          ctx.beginPath()
          ctx.moveTo(x1, baseline)
          // Control points rise above the apex to produce a complete arch.
          ctx.bezierCurveTo(x1, baseline - rise * 1.32, x2, baseline - rise * 1.32, x2, baseline)
          ctx.stroke()
          if (focused) {
            ctx.fillStyle = colors[bookIndices[source]]
            ctx.fillRect(x2 - 2, baseline - 4, 4, 4)
          }
        }
        if (cursor < edges.length) frame = requestAnimationFrame(batch)
        else setDrawing(false)
      }
      frame = requestAnimationFrame(batch)
    }
    const observer = new ResizeObserver(draw)
    observer.observe(element)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [books, edges, selectedBook, focused])

  return (
    <figure className="reference-graph" aria-label="Bible cross-reference arc graph">
      <div className="reference-graph__status names-meta" role="status">
        {unavailable
          ? 'This browser cannot draw the graph. Use the Cross tab to read the references.'
          : drawing
            ? 'Drawing verse connections…'
            : `${edges.length.toLocaleString('en-US')} verse connections shown`}
      </div>
      <div
        className="reference-graph__scroll"
        tabIndex={0}
        aria-label="Scrollable graph with 66 Bible books"
      >
        <div className="reference-graph__plot">
          <canvas
            ref={canvas}
            role="img"
            aria-label={`${edges.length.toLocaleString('en-US')} cross-reference arcs. Each line joins a source verse to the first verse of a linked passage. Choose a book or search a verse for details.`}
          />
          <div className="reference-graph__books" aria-label="Choose a source book">
            {books.map((book, index) => (
              <ReferenceBookPreview
                key={book.id}
                book={book}
                scope={scope}
                onPreview={onPreview}
                style={{ '--book-color': bookColor(index) } as CSSProperties}
                pressed={selectedBook === book.id}
                label={`Show connections from ${book.name}`}
                onSelect={() => onSelectBook(book.id)}
              >
                <span>{book.name}</span>
              </ReferenceBookPreview>
            ))}
          </div>
          <div className="reference-graph__testaments">
            <span>Old Testament · 39 books</span>
            <span>New Testament · 27 books</span>
          </div>
        </div>
      </div>
      <figcaption className="names-meta">
        Color follows the source book. Books have equal spacing; verses run in order within each
        book. Each arc lands on the first verse of a linked passage. Scroll horizontally to explore
        all books.
      </figcaption>
    </figure>
  )
}
