import { MapPinned } from 'lucide-react'
import { Link } from '@adonisjs/inertia/react'
import { PassageLinks, Sources } from './atlas_shared'
import type { ReaderAtlasEntry } from '../../shared/study_atlas'

export type EntitySelection = {
  phrase: string
  reference: string
  entries: ReaderAtlasEntry[]
}

export default function ReaderExplainer({
  selection,
  translation,
}: {
  selection: EntitySelection | null
  translation: string
}) {
  if (!selection)
    return (
      <div className="study-tools-empty">
        <h2>Explainer</h2>
        <p>Select a bold person, place, or term in the passage to read about it here.</p>
      </div>
    )
  return (
    <div className="reader-explainer">
      <p className="tag">{selection.reference}</p>
      {selection.entries.length > 1 && (
        <p>More than one entry matches “{selection.phrase}” in this passage.</p>
      )}
      {selection.entries.map((entry) => (
        <article key={entry.id} className="reader-explainer__entry">
          <p className="tag">{entry.kind}</p>
          <div className="reader-explainer__heading">
            <h2>{entry.name}</h2>
            {entry.mapPlaceId && (
              <a
                className="reader-explainer__map"
                aria-label={`Show ${entry.name} on the 3D atlas`}
                href={`/atlas-3d/?${new URLSearchParams({
                  place: entry.mapPlaceId,
                  ref: selection.reference,
                  translation,
                })}`}
              >
                <MapPinned size={15} aria-hidden="true" />
                Show on map
              </a>
            )}
          </div>
          <p className="reader-explainer__qualifier">{entry.qualifier}</p>
          <p>{entry.summary}</p>
          {entry.article
            .filter((paragraph) => paragraph !== entry.summary)
            .map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          {!!entry.dictionary?.length && (
            <section>
              <h3>Meaning & background</h3>
              {entry.dictionary.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </section>
          )}
          {entry.location && (
            <section>
              <h3>Location</h3>
              <p>
                {entry.location.modernName} · {entry.location.confidence}
              </p>
              <p>{entry.location.note}</p>
            </section>
          )}
          {entry.warnings?.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
          <section>
            <h3>In this chapter</h3>
            <PassageLinks
              key={`${entry.id}:${selection.reference}`}
              references={entry.references}
            />
          </section>
          <Link
            className="il"
            href={`/atlas/${entry.id}?passage=${encodeURIComponent(selection.reference)}&translation=${translation}`}
          >
            Open full study entry
          </Link>
          <details>
            <summary>Sources & attribution</summary>
            <Sources sources={entry.sources} />
          </details>
        </article>
      ))}
    </div>
  )
}
