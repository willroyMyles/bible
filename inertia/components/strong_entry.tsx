import { Link } from '@adonisjs/inertia/react'
import type { StrongSummary } from '../../shared/strongs.js'

export default function StrongEntryDetails({
  entry,
  passage = '',
  link = false,
}: {
  entry: StrongSummary
  passage?: string
  link?: boolean
}) {
  return (
    <section className="strong-entry" aria-label={`${entry.id} dictionary entry`}>
      <p className="tag">
        {entry.language} · {entry.id}
      </p>
      <h2>
        <bdi
          lang={entry.language === 'Greek' ? 'grc' : entry.language === 'Aramaic' ? 'arc' : 'he'}
        >
          {entry.lemma}
        </bdi>
      </h2>
      <p className="strong-transliteration">
        {entry.transliteration}
        {entry.pronunciation && ` · ${entry.pronunciation}`}
      </p>
      {entry.dictionarySource !== 'stepbible' && (
        <div>
          <p className="strong-muted">Strong’s entry · derivation and definition</p>
          <p>
            {[entry.derivation, entry.definition].filter(Boolean).join(' ') ||
              'No definition supplied in this source.'}
          </p>
        </div>
      )}
      {entry.dictionarySource !== 'stepbible' && (
        <dl>
          <dt>KJV renderings</dt>
          <dd>{entry.renderings || 'Not supplied'}</dd>
        </dl>
      )}
      {entry.stepBible && (
        <section className="strong-senses" aria-label="STEPBible word senses">
          <h3>STEPBible word senses</h3>
          <p className="strong-muted">
            Possible meanings of this dictionary entry. A verse’s Strong’s number does not identify
            which sense applies; read each meaning in context.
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
          ? `${entry.verseCount.toLocaleString()} tagged KJV verses`
          : 'No matches in our KJV tagging'}
        {' · '}meanings depend on context.
      </p>
      {link && (
        <Link
          className="btn btn--primary"
          href={`/concordance?id=${entry.id}${passage ? `&passage=${encodeURIComponent(passage)}` : ''}`}
        >
          Explore {entry.id} occurrences
        </Link>
      )}
    </section>
  )
}
