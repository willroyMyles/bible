import type { JSONDataTypes } from '@adonisjs/core/types/transformers'
import { Link } from '@adonisjs/inertia/react'
import type { HebrewName } from '../../shared/hebrew_names'
import { HebrewNames, HebrewSource } from '~/components/hebrew_names'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import { PassageLinks } from '~/components/atlas_shared'
import { displayValue, titleCase } from '~/pages/names'

type Props = {
  record: {
    id: number
    name: string
    data: Record<string, JSONDataTypes>
    hebrew: HebrewName[]
    meaning: { text: string; sources: string[] } | null
    sourceKey: string
  }
}
export default function NameEntry({ record }: Props) {
  const references = Array.isArray(record.data.refs)
    ? record.data.refs.filter((ref): ref is string => typeof ref === 'string')
    : []
  return (
    <Page
      title={record.name}
      description={`${titleCase(record.data.category)} · BibleAsk source record`}
      actions={
        <Link className="btn btn--secondary" href="/names">
          Names library
        </Link>
      }
    >
      <article className="atlas atlas-article">
        <p className="atlas-lead">{displayValue(record.data.description)}</p>
        <section className="atlas-section">
          <h2>Passages from the source</h2>
          {references.length ? (
            <PassageLinks references={references} />
          ) : (
            <p>No passage references supplied.</p>
          )}
        </section>
        <section className="atlas-section">
          <h2>Hebrew name and meaning</h2>
          <HebrewNames forms={record.hebrew} note={record.meaning?.text} />
          {record.hebrew.length > 0 && (
            <p className="names-meta">
              <HebrewSource />
            </p>
          )}
        </section>
        <section className="atlas-section">
          <h2>Behind the Name</h2>
          {record.meaning ? (
            <>
              <p>{record.meaning.text}</p>
              <div className="atlas-passages">
                {record.meaning.sources.map((url, i) => (
                  <a key={url} className="il" href={url} target="_blank" rel="noreferrer">
                    Meaning source {i + 1}
                  </a>
                ))}
              </div>
            </>
          ) : (
            <p>No personal-name entry in the Behind the Name catalog.</p>
          )}
        </section>
        <section className="atlas-section">
          <h2>Related entries</h2>
          <p>
            This is a separate source identity. Shared spelling and source-reported aliases do not
            establish a verified match to a study atlas entity.
          </p>
          <Link className="il" href={`/atlas?search=${encodeURIComponent(record.name)}`}>
            Find related study atlas entries
          </Link>
          {' · '}
          <Link className="il" href={'/family-tree?search=' + encodeURIComponent(record.name)}>
            Search family tree
          </Link>
        </section>
        <details className="atlas-provenance">
          <summary>Source details</summary>
          <dl className="atlas-details">
            {Object.entries(record.data)
              .filter(([key]) => key !== 'refs' && key !== 'description')
              .map(([key, value]) => (
                <div key={key}>
                  <dt>{key === 'aliasOf' ? 'Alias (reported by source)' : key}</dt>
                  <dd>{displayValue(value)}</dd>
                </div>
              ))}
          </dl>
        </details>
        <section className="atlas-section">
          <h2>Enrichment coverage</h2>
          <p>
            Family relationships, maps, and chronology have not been reviewed for this source
            identity. Explore the study atlas for independently cited entries.
          </p>
          <a
            className="il"
            href="https://bibleask.org/wp-json/bibleask-labs/v1/names"
            target="_blank"
            rel="noreferrer"
          >
            BibleAsk names source
          </a>
        </section>
      </article>
    </Page>
  )
}
NameEntry.layout = [AppLayout]
