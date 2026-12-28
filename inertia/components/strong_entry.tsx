import { formatNumber } from '../../shared/format_number.js'
import { Fragment } from 'react'
import { Link } from '@adonisjs/inertia/react'
import type { StrongSummary } from '../../shared/strongs.js'

export function VerseQuote({
  text,
  spans = [],
}: {
  text: string
  spans?: { start: number; end: number }[]
}) {
  return (
    <blockquote>
      {spans.map((span, i) => (
        <Fragment key={span.start}>
          {text.slice(i ? spans[i - 1].end : 0, span.start)}
          <mark>{text.slice(span.start, span.end)}</mark>
        </Fragment>
      ))}
      {text.slice(spans.at(-1)?.end ?? 0)}
    </blockquote>
  )
}

export default function StrongEntryDetails({
  entry,
  passage = '',
  translation = 'kjv',
  link = false,
}: {
  entry: StrongSummary
  passage?: string
  translation?: string
  link?: boolean
}) {
  const senses = entry.stepBible?.senses
  const shortMeaning = senses?.length === 1 ? senses[0].gloss : null
  const params = new URLSearchParams({ id: entry.id })
  if (passage) {
    params.set('passage', passage)
    params.set('translation', translation)
  }
  const origin = entry.derivation
    .replace(/;$/, '')
    .split(/(\b[HG]\d+\b)/g)
    .map((part, index) => {
      if (!entry.originIds?.includes(part)) return part
      const related = new URLSearchParams(params)
      related.set('id', part)
      return (
        <Link key={index} className="il" href={`/concordance?${related}`}>
          {part}
        </Link>
      )
    })
  const comparison = entry.comparison
  return (
    <section
      className="strong-entry"
      data-entry={entry.id}
      tabIndex={link ? -1 : undefined}
      aria-label={`${entry.id} dictionary entry`}
    >
      <div>
        <p className="tag">
          {entry.language} dictionary form · Strong’s {entry.id}
        </p>
        <h2>
          <bdi
            lang={entry.language === 'Greek' ? 'grc' : entry.language === 'Aramaic' ? 'arc' : 'he'}
          >
            {entry.lemma}
          </bdi>
          {entry.transliteration && (
            <span className="strong-transliteration">{entry.transliteration}</span>
          )}
        </h2>
        {entry.pronunciation && <p className="strong-muted">Pronounced {entry.pronunciation}</p>}
      </div>
      <dl className="strong-definition">
        <dt>Meaning</dt>
        <dd>
          {shortMeaning && <strong>{shortMeaning}</strong>}
          {entry.definition && entry.definition !== shortMeaning && <p>{entry.definition}</p>}
          {!shortMeaning && !entry.definition && 'See the word senses below.'}
        </dd>
        {entry.dictionarySource !== 'stepbible' && (
          <>
            <dt>Root and origin</dt>
            <dd>
              {entry.derivation === 'a primitive root;' ? (
                'Strong’s lists this word as a root.'
              ) : !entry.derivation ? (
                'No origin supplied by Strong’s.'
              ) : /^(perhaps|probably|apparently|possibly)\b/i.test(entry.derivation) ? (
                <details>
                  <summary>Uncertain origin</summary>Strong’s entry · {origin}
                </details>
              ) : (
                origin
              )}
            </dd>
            <dt>KJV translations</dt>
            <dd>{entry.renderings || 'Not supplied'}</dd>
          </>
        )}
      </dl>
      {comparison && (
        <details className="strong-comparison">
          <summary>Compare the same word in {comparison.reference} (KJV)</summary>
          <VerseQuote text={comparison.text} spans={comparison.spans} />
        </details>
      )}
      {entry.stepBible && (
        <section className="strong-senses" aria-label="STEPBible word senses">
          <h3>STEPBible word senses</h3>
          <p className="strong-muted">
            Read the surrounding verses to see which meaning fits. The root alone can’t tell you.
          </p>
          {entry.stepBible.senses.map((sense) => (
            <details key={sense.id} className="strong-sense">
              <summary>
                {sense.gloss || sense.lemma} <span className="strong-muted">· {sense.id}</span>
              </summary>
              <p>
                <bdi
                  lang={
                    sense.language === 'greek' ? 'grc' : sense.language === 'aramaic' ? 'arc' : 'he'
                  }
                >
                  {sense.lemma}
                </bdi>{' '}
                {sense.transliteration} · {sense.language}
              </p>
              {sense.partOfSpeech && (
                <p className="strong-muted">Part of speech: {sense.partOfSpeech}</p>
              )}
              <p className="strong-sense-definition">
                {sense.definition || 'No definition supplied.'}
              </p>
            </details>
          ))}
          <p className="strong-muted">
            <a className="il" href="https://www.stepbible.org/">
              STEPBible.org / Tyndale House, Cambridge
            </a>
            {' · '}
            <a className="il" href="https://creativecommons.org/licenses/by/4.0/">
              CC BY 4.0
            </a>
            {' · '}
            <a
              className="il"
              href={`https://bible.helloao.org/api/d/stepbible-lexicon/lexicon/${entry.stepBible.id}.json`}
            >
              Source entry
            </a>
            {' · '}
            <a className="il" href="/licenses/stepbible.txt">
              Attribution & changes
            </a>
          </p>
        </section>
      )}
      <p className="strong-muted">
        {entry.verseCount
          ? `${formatNumber(entry.verseCount)} tagged KJV verses`
          : 'No matches in our KJV tagging'}
        {' · '}meanings depend on context.
      </p>
      {link && (
        <Link className="btn btn--primary" href={`/concordance?${params}`}>
          Explore {entry.id} occurrences
        </Link>
      )}
    </section>
  )
}
