import { useModal } from '~/hooks/use_modal'
import { X } from 'lucide-react'
import { useResource } from '~/hooks/use_resource'
import { recordActivity } from '~/hooks/use_activity'
import { useEffect, useState, Fragment, type ReactNode } from 'react'
import StrongEntryDetails, { VerseQuote } from './strong_entry'
import type { StrongSummary, StrongVerse, VerseWord, WordSpan } from '../../shared/strongs.js'
import '../css/strongs.css'

export type WordSelection = {
  ids: string[]
  phrase: string
  reference: string
  translation: string
  verseText?: string
  explain?: () => void
  linkedPhrase?: boolean
  outsideNumbering?: boolean
  highlight?: { start: number; end: number }
  positions?: number[]
  choices?: WordSelection[]
  source?: StrongVerse
  origin?: 'interlinear' | 'comparison'
  word?: {
    transliteration: string | null
    gloss: string | null
    parsing: string | null
  }
}

// KJV tags sometimes split one verb around a separately tagged negation.
// Keep the negation independently selectable and avoid joining repeated nouns.
function verbPhrase(text: string, spans: WordSpan[], index: number) {
  for (const start of [index - 2, index]) {
    const first = spans[start]
    const last = spans[start + 2]
    if (
      !first ||
      !last ||
      first.ids.length !== 1 ||
      last.ids.length !== 1 ||
      first.ids[0] !== last.ids[0]
    )
      continue
    if (
      !/^(?:shall|shalt|should|shouldest|will|wilt|would|wouldest|do|did|does|doth|didst|may|might|can|could|must)\s+not\s+$/i.test(
        text.slice(first.start, last.start)
      )
    )
      continue
    return { start: first.start, end: last.end }
  }
  return spans[index]
}

export function StrongVerseText({
  text,
  links,
  translation,
  reference,
  onSelect,
  renderText = (value) => value,
  excludedSpans = [],
}: {
  text: string
  links?: WordSpan[] | null
  translation: string
  reference: string
  onSelect: (selection: WordSelection) => void
  renderText?: (text: string, offset: number) => ReactNode
  excludedSpans?: { start: number; end: number }[]
}) {
  if (!links) return <>{renderText(text, 0)}</>
  const spans = links.filter(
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
              aria-haspopup="dialog"
              onClick={() => {
                if (window.getSelection()?.isCollapsed === false) return
                const highlight = translation === 'kjv' ? verbPhrase(text, spans, index) : span
                onSelect({
                  ids: span.ids,
                  phrase: text.slice(highlight.start, highlight.end),
                  linkedPhrase: highlight !== span,
                  reference,
                  translation,
                  verseText: text,
                  highlight,
                  positions: span.position === undefined ? undefined : [span.position],
                })
              }}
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

export function useVerseWords(selection: WordSelection) {
  return useResource<{ words: VerseWord[] }>(
    selection.verseText && !selection.outsideNumbering
      ? '/concordance/verse?reference=' + encodeURIComponent(selection.reference)
      : null
  )
}

export function StrongWordModal({
  selection: initial,
  onClose,
}: {
  selection: WordSelection
  onClose: () => void
}) {
  const [selection, setSelection] = useState(initial)
  const { dialog, close } = useModal(onClose)
  const [picked, setPicked] =
    useState<Pick<WordSelection, 'ids' | 'phrase' | 'positions'>>(selection)
  const { ids, positions, phrase } = picked
  const verse = useVerseWords(selection)
  const words = verse.data?.words
  // A KJV tag can identify several forms in the same verse. Only Berean
  // links have exact positions in the local interlinear.
  const matches = words?.filter((word, i) =>
    positions ? positions.includes(i) : word.id && ids.includes(word.id)
  )
  const [result, setResult] = useState<{
    key: string
    entries: StrongSummary[]
    error: string
  } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const passage = selection.reference
  const key = `${passage}:${ids.join('|')}:${attempt}`
  const loading = ids.length > 0 && result?.key !== key
  const entries = result?.key === key ? result.entries : []
  const error = result?.key === key ? result.error : ''
  useEffect(() => {
    if (!ids.length) return
    const controller = new AbortController()
    // A selected passage can contain more IDs than the lookup endpoint's 12-ID limit.
    const batches: string[][] = []
    for (let index = 0; index < ids.length; index += 12) batches.push(ids.slice(index, index + 12))
    Promise.all(
      batches.map(async (batch) => {
        const response = await fetch(
          `/concordance/lookup?ids=${encodeURIComponent(batch.join('|'))}&passage=${encodeURIComponent(passage)}`,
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
  }, [ids, key, passage])
  return (
    <dialog
      ref={dialog}
      className="strong-modal"
      aria-labelledby="strong-modal-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="strong-modal-body">
        <header>
          <div>
            <p className="tag">
              {selection.reference} ·{' '}
              {selection.origin === 'interlinear'
                ? 'Berean interlinear'
                : selection.translation.toUpperCase()}
            </p>
            <h2 id="strong-modal-title" aria-live="polite">
              {phrase}
            </h2>
          </div>
          <button
            type="button"
            className="strong-close"
            aria-label="Close word study"
            onClick={close}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        {initial.choices && (
          <label>
            Study verse
            <select
              value={selection.reference}
              onChange={(event) => {
                const choice = initial.choices!.find(
                  (item) => item.reference === event.target.value
                )!
                setSelection(choice)
                setPicked(choice)
              }}
            >
              {initial.choices.map((choice) => (
                <option key={choice.reference}>{choice.reference}</option>
              ))}
            </select>
          </label>
        )}
        {initial.choices && !selection.verseText && (
          <section className="strong-context" aria-label="Selected scripture">
            <blockquote>
              <mark>{selection.phrase}</mark>
            </blockquote>
          </section>
        )}
        {selection.verseText && (
          <section className="strong-context" aria-label="English verse">
            <VerseQuote
              text={selection.verseText}
              spans={selection.highlight ? [selection.highlight] : []}
            />
            {picked === selection && selection.origin === 'comparison' && (
              <p className="strong-muted">
                This match comes from the Berean translation of the verse. The selected text has no
                direct word link.
              </p>
            )}
            {picked === selection && selection.linkedPhrase && (
              <p className="strong-muted">
                The first and last words of this phrase share one original verb. “Not” is tagged
                separately. The dictionary explains the verb across the phrase.
              </p>
            )}
            {selection.explain && (
              <button
                type="button"
                className="il"
                onClick={async () => {
                  await close()
                  selection.explain?.()
                }}
              >
                Explore background for {selection.phrase}
              </button>
            )}
            {selection.outsideNumbering ? (
              <p className="strong-muted">
                This translation numbers the passage differently. There’s no matching Berean verse
                at this number.
              </p>
            ) : verse.error ? (
              <div role="alert">
                Could not load the words for this verse.{' '}
                <button type="button" onClick={verse.retry}>
                  Try again
                </button>
              </div>
            ) : !words ? (
              <p role="status">Loading original words…</p>
            ) : !words.length ? (
              <p className="strong-muted">The Berean interlinear has no words for this verse.</p>
            ) : (
              <details open={!selection.ids.length && !selection.source}>
                <summary>Choose a phrase from the Berean interlinear</summary>
                <div className="strong-phrases">
                  {words.map((word, position) => (
                    <button
                      type="button"
                      key={position}
                      aria-pressed={positions?.includes(position) ?? false}
                      title={word.text}
                      onClick={() =>
                        setPicked({
                          ids: word.id ? [word.id] : [],
                          phrase: word.gloss || word.text,
                          positions: [position],
                        })
                      }
                    >
                      {word.gloss || <bdi>{word.text}</bdi>}
                    </button>
                  ))}
                </div>
              </details>
            )}
          </section>
        )}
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
                    onClick={() =>
                      setPicked({ ids: w.ids, phrase: w.text || 'Not separately translated' })
                    }
                  >
                    {w.text || '(not separately translated)'} <small>{w.ids.join(' · ')}</small>
                  </button>
                ))}
            </div>
          </section>
        )}
        {!!matches?.length && (
          <section className="strong-forms" aria-label="Word in this verse">
            <p className="tag">
              {positions ? 'In this verse' : 'Matching forms in this verse'} · Berean
            </p>
            {matches.length > 3 ? (
              <details>
                <summary>Show all {matches.length} matching forms</summary>
                <WordForms matches={matches} />
              </details>
            ) : (
              <WordForms matches={matches} />
            )}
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
        {entries.length > 1 && (
          <nav aria-label="Dictionary entries" className="strong-phrases">
            {entries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  const target = dialog.current?.querySelector<HTMLElement>(
                    `[data-entry="${entry.id}"]`
                  )
                  target?.focus({ preventScroll: true })
                  target?.scrollIntoView({ block: 'start' })
                }}
              >
                {entry.transliteration || entry.lemma} · {entry.id}
              </button>
            ))}
          </nav>
        )}
        {entries.map((entry) => (
          <StrongEntryDetails
            key={entry.id}
            entry={entry}
            passage={selection.reference}
            translation={selection.translation}
            link
          />
        ))}
        <p className="strong-muted">
          Historical dictionary · Open Scriptures. Word senses · STEPBible.{' '}
          {selection.translation === 'kjv' && !selection.origin && 'Verse tags · CrossWire KJV. '}
          Word forms ·{' '}
          <a className="il" href="https://bible.helloao.org/api/d/bsb-interlinear/books.json">
            Berean interlinear via Free Use Bible API
          </a>
          .{' '}
          <a className="il" href="/licenses/strongs-sources.txt">
            Source notices
          </a>
        </p>
      </div>
    </dialog>
  )
}

function WordForms({ matches }: { matches: VerseWord[] }) {
  return (
    <div className="strong-form-list">
      {matches.map((word, i) => (
        <div key={i}>
          <bdi
            lang={word.language === 'greek' ? 'grc' : word.language === 'aramaic' ? 'arc' : 'he'}
          >
            {word.text}
          </bdi>
          <span>{word.transliteration}</span>
          <strong>{word.gloss || 'Not separately translated'}</strong>
          {matches.length > 1 && <small>{word.id}</small>}
          {word.parsing && <p className="strong-muted">{word.parsing}</p>}
          {!word.id && (
            <p className="strong-muted">No Strong’s number is supplied for this word.</p>
          )}
        </div>
      ))}
    </div>
  )
}
