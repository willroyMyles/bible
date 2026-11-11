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
      <div>
        <p className="strong-muted">Strong’s entry · derivation and definition</p>
        <p>
          {[entry.derivation, entry.definition].filter(Boolean).join(' ') ||
            'No definition supplied in this source.'}
        </p>
      </div>
      <dl>
        <dt>KJV renderings</dt>
        <dd>{entry.renderings || 'Not supplied'}</dd>
      </dl>
      <p className="strong-muted">
        {entry.verseCount.toLocaleString()} tagged verses · meanings depend on context.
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
