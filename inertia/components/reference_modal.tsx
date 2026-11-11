import { recordActivity } from '~/hooks/use_activity'
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

type Chapter = {
  book: string
  chapter: number
  verses: string[]
  verse: number
  endVerse: number
}

export function referenceHref(reference: string) {
  const verse = reference.match(/:(\d+)/)?.[1]
  return `/bible?reference=${encodeURIComponent(reference)}${verse ? `#verse-${verse}` : ''}`
}

export default function ReferenceModal({
  reference,
  onClose,
}: {
  reference: string
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const selectedVerse = useRef<HTMLParagraphElement>(null)
  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const element = dialog.current!
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    element.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = previousOverflow
      opener?.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(
          `/bible/reference?reference=${encodeURIComponent(reference)}`,
          {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          }
        )
        if (!response.ok) {
          throw new Error(
            response.status === 404
              ? 'This reference could not be found in the King James Version.'
              : 'We couldn’t load this chapter. Please try again.'
          )
        }
        const data: Chapter = await response.json()
        if (!controller.signal.aborted) {
          setChapter(data)
          void recordActivity({
            event: 'passagePreviews',
            unique: { kind: 'references', id: reference.replace(/–/g, '-') },
          })
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          void recordActivity({ event: 'lookupFailures' })
          setError(cause instanceof Error ? cause.message : 'We couldn’t load this chapter.')
        }
      }
    }
    void load()
    return () => controller.abort()
  }, [reference, attempt])

  useEffect(() => {
    if (chapter) selectedVerse.current?.scrollIntoView({ block: 'center' })
  }, [chapter])

  return (
    <dialog
      ref={dialog}
      className="reference-modal"
      aria-labelledby="reference-title"
      aria-describedby="reference-description"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="reference-modal__panel">
        <header className="reference-modal__header">
          <div>
            <p className="tag">King James Version</p>
            <h2 id="reference-title">
              {chapter ? `${chapter.book} ${chapter.chapter}` : reference}
            </h2>
            <p id="reference-description" className="names-meta">
              {reference} · Highlighted in its chapter
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost"
            aria-label="Close chapter"
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="reference-modal__body" aria-busy={!chapter && !error}>
          {error ? (
            <div role="alert">
              <p>{error}</p>
              <button
                className="btn btn--secondary names-retry"
                onClick={() => {
                  setError('')
                  setAttempt((value) => value + 1)
                }}
              >
                Try again
              </button>
            </div>
          ) : chapter ? (
            <div className="bible-verses">
              {chapter.verses.map((text, index) => {
                const number = index + 1
                const highlighted = number >= chapter.verse && number <= chapter.endVerse
                return (
                  <p
                    key={number}
                    ref={number === chapter.verse ? selectedVerse : undefined}
                    className={highlighted ? 'bible-verse--highlighted' : undefined}
                    aria-current={highlighted ? 'location' : undefined}
                  >
                    <sup aria-label={`Verse ${number}`}>{number}</sup>
                    {text}
                  </p>
                )
              })}
            </div>
          ) : (
            <p role="status">Loading chapter…</p>
          )}
        </div>
        <footer className="reference-modal__footer">
          <a className="il" href={referenceHref(reference)}>
            Open in Bible reader
          </a>
          <button type="button" className="btn btn--secondary btn--sm" onClick={onClose}>
            Close
          </button>
        </footer>
      </div>
    </dialog>
  )
}
