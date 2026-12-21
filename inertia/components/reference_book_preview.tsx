import type { ThreadFilters } from '../../shared/reader_threads.js'
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { browseBookReferences } from '../../app/services/bible_cross_references.js'
import { referenceHref } from './reference_modal'

export type ReferenceScope = {
  query: string
  selectedBook: string
  selectedChapter: number | null
  filters?: ThreadFilters
}

export default function ReferenceBookPreview({
  book,
  scope,
  onPreview,
  children,
  onSelect,
  className,
  style,
  pressed,
  label,
  openOnHover = true,
}: {
  book: { id: string; name: string }
  scope: ReferenceScope
  onPreview: (reference: string) => void
  children: ReactNode
  onSelect?: () => void
  className?: string
  style?: CSSProperties
  pressed?: boolean
  label?: string
  openOnHover?: boolean
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [position, setPosition] = useState<CSSProperties | null>(null)
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<ReturnType<typeof browseBookReferences> | null>(null)
  const [error, setError] = useState(false)
  const active = Boolean(scope.selectedBook || scope.query)
  const open = position !== null
  const keepOpen = () => {
    if (timer.current) clearTimeout(timer.current)
  }
  const close = () => {
    keepOpen()
    timer.current = setTimeout(() => setPosition(null), 220)
  }
  const show = () => {
    keepOpen()
    if (!active || open) return
    const rect = trigger.current!.getBoundingClientRect()
    const width = Math.min(360, window.innerWidth - 24)
    const below = window.innerHeight - rect.bottom
    const above = rect.top
    setPage(1)
    setResult(null)
    setError(false)
    setPosition({
      width,
      left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
      ...(below >= Math.min(360, above)
        ? { top: rect.bottom + 6, maxHeight: Math.min(420, Math.max(120, below - 18)) }
        : {
            bottom: window.innerHeight - rect.top + 6,
            maxHeight: Math.min(420, Math.max(120, above - 18)),
          }),
    })
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )
  useEffect(() => {
    if (!open) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        // Focus before closing so onFocus does not reopen the preview.
        if (panel.current?.contains(document.activeElement)) trigger.current?.focus()
        setPosition(null)
      }
    }
    const outside = (event: PointerEvent) => {
      if (
        !panel.current?.contains(event.target as Node) &&
        !trigger.current?.contains(event.target as Node)
      )
        setPosition(null)
    }
    document.addEventListener('keydown', dismiss)
    document.addEventListener('pointerdown', outside)
    return () => {
      document.removeEventListener('keydown', dismiss)
      document.removeEventListener('pointerdown', outside)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const params = new URLSearchParams({ ...scope.filters, target: book.id, page: String(page) })
    if (scope.query) params.set('verse', scope.query)
    else {
      params.set('book', scope.selectedBook)
      if (scope.selectedChapter) params.set('chapter', String(scope.selectedChapter))
    }
    fetch(`/cross-references/book-references?${params}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load references')
        const data = await response.json()
        if (!controller.signal.aborted) setResult(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [
    open,
    book.id,
    scope.query,
    scope.selectedBook,
    scope.selectedChapter,
    scope.filters,
    page,
    attempt,
  ])

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={className}
        style={style}
        aria-label={label ?? `References to ${book.name}`}
        aria-pressed={pressed}
        aria-expanded={active ? open : undefined}
        aria-haspopup={active ? 'dialog' : undefined}
        aria-controls={open ? id : undefined}
        onMouseEnter={openOnHover ? show : keepOpen}
        onMouseLeave={close}
        onFocus={openOnHover ? show : keepOpen}
        onBlur={(event) => {
          if (!panel.current?.contains(event.relatedTarget)) close()
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && open) {
            event.preventDefault()
            panel.current?.querySelector<HTMLElement>('a, button')?.focus()
          }
        }}
        onClick={() => {
          if (onSelect) onSelect()
          else show()
        }}
      >
        {children}
      </button>
      {position &&
        createPortal(
          <div
            id={id}
            ref={panel}
            className="reference-book-preview"
            role="dialog"
            aria-label={`References to ${book.name}`}
            style={position}
            onMouseEnter={keepOpen}
            onMouseLeave={() => {
              if (!panel.current?.contains(document.activeElement)) close()
            }}
            onFocus={keepOpen}
            onBlur={(event) => {
              if (
                !event.currentTarget.contains(event.relatedTarget) &&
                event.relatedTarget !== trigger.current
              )
                close()
            }}
          >
            <header>
              <div>
                <strong>{book.name}</strong>
                <p className="names-meta">
                  From{' '}
                  {scope.query ||
                    `${scope.selectedBook.replaceAll('-', ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase())}${scope.selectedChapter ? ` ${scope.selectedChapter}` : ''}`}
                </p>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                aria-label="Close references"
                onClick={() => {
                  trigger.current?.focus()
                  setPosition(null)
                }}
              >
                ×
              </button>
            </header>
            {error ? (
              <div role="alert">
                <p>Couldn’t load references.</p>
                <button
                  className="il"
                  onClick={() => {
                    setError(false)
                    setResult(null)
                    setAttempt((value) => value + 1)
                  }}
                >
                  Try again
                </button>
              </div>
            ) : !result ? (
              <p role="status">Loading references…</p>
            ) : (
              <>
                {!result.total && <p>No references to this book in this selection.</p>}
                <ul>
                  {result.references.map((reference, index) => (
                    <li key={`${page}-${index}`}>
                      <span className="names-meta">
                        {reference.source} {reference.incoming ? '←' : '→'}
                      </span>
                      {reference.chapters.map((chapter) => (
                        <a
                          key={chapter.reference}
                          className="il"
                          href={referenceHref(chapter.reference)}
                          aria-haspopup="dialog"
                          onClick={(event) => {
                            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                              return
                            event.preventDefault()
                            onPreview(chapter.reference)
                          }}
                        >
                          {chapter.reference}
                        </a>
                      ))}
                    </li>
                  ))}
                </ul>
                {result.totalPages > 1 && (
                  <nav aria-label="Reference preview pages">
                    <button
                      className="btn btn--secondary btn--sm"
                      disabled={page === 1}
                      onClick={() => {
                        setResult(null)
                        setPage(page - 1)
                      }}
                    >
                      Previous
                    </button>
                    <span className="names-meta">
                      {page} / {result.totalPages}
                    </span>
                    <button
                      className="btn btn--secondary btn--sm"
                      disabled={page === result.totalPages}
                      onClick={() => {
                        setResult(null)
                        setPage(page + 1)
                      }}
                    >
                      Next
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>,
          document.body
        )}
    </>
  )
}
