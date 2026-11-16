import { recordActivity } from '~/hooks/use_activity'
import { useEffect, useRef, useState, Fragment, type ReactNode } from 'react'
import StrongEntryDetails from './strong_entry'
import type { StrongSummary, StrongVerse } from '../../shared/strongs.js'
import '../css/strongs.css'

export type WordSelection = {
  ids: string[]
  phrase: string
  reference: string
  source?: StrongVerse
  origin?: 'interlinear'
  word?: {
    transliteration: string | null
    gloss: string | null
    parsing: string | null
  }
}

export function StrongVerseText({
  text,
  data,
  reference,
  onSelect,
  renderText = (value) => value,
  excludedSpans = [],
}: {
  text: string
  data?: StrongVerse
  reference: string
  onSelect: (selection: WordSelection) => void
  renderText?: (text: string, offset: number) => ReactNode
  excludedSpans?: { start: number; end: number }[]
}) {
  if (!data) return <>{renderText(text, 0)}</>
  if (data.spans === null)
    return (
      <>
        <span className="strong-scripture-text">{renderText(text, 0)}</span>{' '}
        <button
          type="button"
          className="strong-source-button"
          onClick={() => onSelect({ ids: [], phrase: 'Source wording', reference, source: data })}
        >
          Word study ({reference})
        </button>
      </>
    )
  const spans = data.spans.filter(
    (span) =>
      !excludedSpans.some((excluded) => span.start < excluded.end && span.end > excluded.start)
  )
  return (
    <>
      {spans.map((span, index) => {
        const before = text.slice(index ? spans[index - 1].end : 0, span.start)
        const phrase = text.slice(span.start, span.end)
        return (
          <Fragment key={span.start}>
            {renderText(before, index ? spans[index - 1].end : 0)}
            <button
              className="strong-word"
              type="button"
              aria-label={`Study ${phrase}: ${span.ids.join(', ')}`}
              onClick={() => onSelect({ ids: span.ids, phrase, reference })}
            >
              {renderText(phrase, span.start)}
            </button>
          </Fragment>
        )
      })}
      {renderText(text.slice(spans.at(-1)?.end ?? 0), spans.at(-1)?.end ?? 0)}
    </>
  )
}

export function StrongWordModal({
  selection,
  onClose,
}: {
  selection: WordSelection
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [ids, setIds] = useState(selection.ids)
  const [result, setResult] = useState<{
    key: string
    entries: StrongSummary[]
    error: string
  } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const key = `${ids.join('|')}:${attempt}`
  const loading = ids.length > 0 && result?.key !== key
  const entries = result?.key === key ? result.entries : []
  const error = result?.key === key ? result.error : ''
  useEffect(() => {
    const element = dialog.current!
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    element.showModal()
    return () => {
      element.close()
      opener?.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    if (!ids.length) return
    const controller = new AbortController()
    // A selected passage can contain more IDs than the lookup endpoint's 12-ID limit.
    const batches: string[][] = []
    for (let index = 0; index < ids.length; index += 12) batches.push(ids.slice(index, index + 12))
    Promise.all(
      batches.map(async (batch) => {
        const response = await fetch(
          `/concordance/lookup?ids=${encodeURIComponent(batch.join('|'))}`,
          {
            signal: controller.signal,
          }
        )
        if (!response.ok) throw new Error('The dictionary could not be loaded. Please try again.')
        return ((await response.json()) as { entries: StrongSummary[] }).entries
      })
    )
      .then((results) => {
        if (!controller.signal.aborted) {
          setResult({ key, entries: results.flat(), error: '' })
          void recordActivity(
            results.flat().map((entry) => ({
              event: 'wordLookups' as const,
              unique: { kind: 'words' as const, id: entry.id },
            }))
          )
        }
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) {
          setResult({ key, entries: [], error: e.message })
          void recordActivity({ event: 'lookupFailures' })
        }
      })
    return () => controller.abort()
  }, [ids, key])
  return (
    <dialog
      ref={dialog}
      className="strong-modal"
      aria-labelledby="strong-modal-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="strong-modal-body">
        <header>
          <div>
            <p className="tag">
              {selection.reference} ·{' '}
              {selection.origin === 'interlinear' ? 'Berean interlinear' : 'KJV'}
            </p>
            <h2 id="strong-modal-title">{selection.phrase}</h2>
          </div>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Close word study
          </button>
        </header>
        {selection.word && (
          <section className="strong-source-wording" aria-label="Word in this verse">
            <h3>Word in this verse</h3>
            {selection.word.transliteration && <p>{selection.word.transliteration}</p>}
            <p>Berean gloss: {selection.word.gloss || 'Not separately translated'}</p>
            {selection.word.parsing && <p>Grammar: {selection.word.parsing}</p>}
          </section>
        )}
        {selection.source && (
          <section className="strong-source-wording" aria-label="CrossWire source wording">
            <p>
              This verse’s wording differs from our KJV. Select a tagged phrase from the CrossWire
              source below.
            </p>
            <blockquote>{selection.source.sourceText}</blockquote>
            <div>
              {selection.source.words
                .filter((w) => w.ids.length)
                .map((w, i) => (
                  <button
                    type="button"
                    className="strong-source-button"
                    key={i}
                    onClick={() => setIds(w.ids)}
                  >
                    {w.text || '(not separately translated)'} <small>{w.ids.join(' · ')}</small>
                  </button>
                ))}
            </div>
          </section>
        )}
        {loading && <p role="status">Loading dictionary…</p>}
        {error && (
          <div role="alert">
            <p>{error}</p>
            <button className="btn btn--secondary" onClick={() => setAttempt((n) => n + 1)}>
              Retry word lookup
            </button>
          </div>
        )}
        {entries.map((entry) => (
          <StrongEntryDetails key={entry.id} entry={entry} passage={selection.reference} link />
        ))}
        <p className="strong-muted">
          Historical dictionary · Open Scriptures. Word senses · STEPBible.{' '}
          {selection.origin === 'interlinear'
            ? 'Word tags · Berean interlinear via Free Use Bible API.'
            : 'Verse tags · CrossWire KJV.'}{' '}
          <a className="il" href="/licenses/strongs-sources.txt">
            Source notices
          </a>
        </p>
      </div>
    </dialog>
  )
}
