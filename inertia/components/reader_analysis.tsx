import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, ScanText } from 'lucide-react'
import { passageSections } from '../../shared/reader_study.js'
import type { PassageAnalysis } from '../../shared/passage_analysis.js'
import type { ReaderChapter } from './study_reader'
import '../css/reader_analysis.css'

export function analysisRange(chapter: ReaderChapter, verse: number) {
  const sections = passageSections(
    chapter.verseNumbers,
    chapter.verseDetails.filter((v) => v.heading).map((v) => v.number)
  )
  const section = sections.find((numbers) => numbers.includes(verse)) ?? sections[0]
  return { start: section[0], end: section[section.length - 1] }
}

function Note({
  note,
  chapter,
}: {
  note: PassageAnalysis['notes'][number]
  chapter: ReaderChapter
}) {
  const body = note.paragraphs.join('\n\n')
  const excerpt = body.length > 420 ? body.slice(0, body.lastIndexOf(' ', 420)) + '…' : body
  return (
    <article className="reader-analysis__note">
      <a href={note.sourceUrl} target="_blank" rel="noreferrer">
        {chapter.selectedBook.name} {chapter.chapter}:{note.start}
        {note.end !== note.start ? `–${note.end}` : ''}
        {' · '}
        {note.source === 'henry' ? 'Matthew Henry' : 'Editorial explanation'}
      </a>
      <p>{excerpt}</p>
      {body.length > 420 && (
        <details>
          <summary>Read full explanation</summary>
          {note.paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </details>
      )}
      {note.sourceEnd !== undefined && (
        <small>
          The source labels this note through verse {note.sourceEnd}; its text also discusses the
          later verses shown here.
        </small>
      )}
    </article>
  )
}

export default function ReaderAnalysis({
  chapter,
  start,
  end,
  onPassage,
}: {
  chapter: ReaderChapter
  start: number
  end: number
  onPassage: (start: number, end: number) => void
}) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ key: string; data?: PassageAnalysis; error?: string }>()
  const query = new URLSearchParams({
    book: chapter.selectedBook.id,
    chapter: String(chapter.chapter),
    start: String(start),
    end: String(end),
  }).toString()
  const key = `${query}:${attempt}`
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const timer = setTimeout(() => controller.abort(), 15000)
    void fetch(`/bible/analysis?${query}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error('The passage analysis could not be loaded. Please try again.')
        const data: PassageAnalysis = await response.json()
        if (active) setResult({ key, data })
      })
      .catch(() => {
        if (active)
          setResult({ key, error: 'The passage analysis could not be loaded. Please try again.' })
      })
      .finally(() => clearTimeout(timer))
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, key])
  const data = result?.key === key ? result.data : undefined
  const error = result?.key === key ? result.error : undefined
  const sections = passageSections(
    chapter.verseNumbers,
    chapter.verseDetails.filter((v) => v.heading).map((v) => v.number)
  )
  const selected = sections.findIndex((section) => section[0] === start && section.at(-1) === end)
  const containing = sections.findIndex((section) => section.includes(start))
  const jump = (index: number) => onPassage(sections[index][0], sections[index].at(-1)!)
  const focus = data
    ? [
        ...new Set(
          data.notes.flatMap((note) =>
            note.outline.length ? note.outline : [note.paragraphs[0].split(/(?<=[.!?])\s+/)[0]]
          )
        ),
      ]
    : []
  return (
    <div className="reader-analysis">
      <header>
        <p className="tag">
          <ScanText size={14} aria-hidden="true" /> Passage study
        </p>
        <h2>Analysis</h2>
        <p>Who, what, when, where, and why.</p>
      </header>
      <label>
        Passage to analyze
        <select
          value={selected < 0 ? 'custom' : selected}
          onChange={(event) => jump(Number(event.target.value))}
        >
          {selected < 0 && (
            <option value="custom">
              {chapter.selectedBook.name} {chapter.chapter}:{start}
              {end !== start ? `–${end}` : ''} · Selected verses
            </option>
          )}
          {sections.map((section, index) => (
            <option key={section[0]} value={index}>
              {chapter.selectedBook.name} {chapter.chapter}:{section[0]}
              {section.length > 1 ? `–${section.at(-1)}` : ''}
              {' · '}
              {chapter.verseDetails.find((v) => v.number === section[0])?.heading ?? 'Passage'}
            </option>
          ))}
        </select>
      </label>
      <div className="reader-analysis__navigation">
        <button
          type="button"
          aria-label="Analyze previous passage"
          disabled={containing <= 0}
          onClick={() => jump(containing - 1)}
        >
          <ArrowLeft size={15} /> Previous
        </button>
        <span>
          {Math.max(0, containing) + 1} / {sections.length}
        </span>
        <button
          type="button"
          aria-label="Analyze next passage"
          disabled={containing >= sections.length - 1}
          onClick={() => jump(containing + 1)}
        >
          Next <ArrowRight size={15} />
        </button>
      </div>
      <div aria-live="polite" aria-busy={!data && !error}>
        {error ? (
          <div role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </div>
        ) : !data ? (
          <p role="status">Loading passage analysis…</p>
        ) : (
          <>
            <h3 className="reader-analysis__reference">{data.reference}</h3>
            <p className="reader-analysis__scope">
              Book context identifies the writer and first readers. Passage notes explain the
              selected verses and may cover a wider range.
            </p>
            <section className="reader-analysis__answer">
              <span className="tag">Who · Book context</span>
              <h3>Who is the writer?</h3>
              <p>{data.bookContext.writer}</p>
            </section>
            <section className="reader-analysis__answer">
              <span className="tag">Who · Book context</span>
              <h3>Who is the audience?</h3>
              <p>{data.bookContext.audience}</p>
            </section>
            <section className="reader-analysis__answer">
              <span className="tag">What · Passage focus</span>
              <h3>What is the writer trying to convey?</h3>
              <ul>
                {focus.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <small>Outline or opening explanation from the passage notes below.</small>
            </section>
            <section className="reader-analysis__answer">
              <span className="tag">When · Historical & literary setting</span>
              <h3>When is this taking place?</h3>
              <p>{data.setting?.when ?? data.bookContext.when}</p>
              <small>
                {data.setting
                  ? 'Narrative context for this section.'
                  : 'Broader book context; a precise date for these verses has not been established here.'}{' '}
                The time of the events is distinct from the time of writing.
              </small>
            </section>
            <section className="reader-analysis__answer">
              <span className="tag">Where · Setting & places</span>
              <h3>Where is this taking place?</h3>
              <p>{data.setting?.where ?? data.bookContext.where}</p>
              {!data.setting && (
                <small>Broader book setting; see the passage notes for individual scenes.</small>
              )}
              {!!data.places.length && (
                <details>
                  <summary>Places linked to this passage ({data.places.length})</summary>
                  <small>
                    Referenced places are not necessarily where the action happens. Each entry has
                    its own sources.
                  </small>
                  <ul>
                    {data.places.map((place) => (
                      <li key={place.href}>
                        <a href={place.href}>{place.name}</a>
                        <p>{place.summary}</p>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
            <section className="reader-analysis__answer">
              <span className="tag">Why · Purpose & explanation</span>
              <h3>Why is this happening?</h3>
              <p>
                <strong>Purpose in the book:</strong> {data.bookContext.why}
              </p>
              <p className="reader-analysis__scope">
                Passage context and interpretation follow. Henry’s historical Christian commentary
                represents his reading of the text.
              </p>
              {data.notes.map((note) => (
                <Note key={`${note.source}:${note.start}`} note={note} chapter={chapter} />
              ))}
            </section>
            <footer className="reader-analysis__sources">
              <h3>Sources & reading context</h3>
              <p>
                Book context is an editorial summary. Traditional attributions, uncertain dates, and
                disputed identities are labeled.
              </p>
              <ul>
                {[
                  ...new Set([...(data.setting?.references ?? []), ...data.bookContext.references]),
                ].map((reference) => (
                  <li key={reference}>
                    <a
                      href={`/bible?reference=${encodeURIComponent(reference)}&translation=${chapter.translation}`}
                    >
                      {reference}
                    </a>
                  </li>
                ))}
              </ul>
              <p>
                <a href="https://www.ccel.org/ccel/henry/mhcc" target="_blank" rel="noreferrer">
                  Matthew Henry’s Concise Commentary
                </a>{' '}
                · Public domain, digitized by Christian Classics Ethereal Library. Historical
                wording and interpretations retained; markup removed and ranges indexed for this
                reader.
              </p>
              <a href="/licenses/passage-analysis.txt" target="_blank" rel="noreferrer">
                Attribution & indexing notes
              </a>
            </footer>
          </>
        )}
      </div>
    </div>
  )
}
