import type { JSONDataTypes } from '@adonisjs/core/types/transformers'
import { Link } from '@adonisjs/inertia/react'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import { PassageLinks } from '~/components/atlas_shared'
import { displayValue, titleCase } from '~/pages/names'

type Props = {
  record: {
    id: number
    name: string
    data: Record<string, JSONDataTypes>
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
        <p>
          This is a separate source identity. Shared spelling and source-reported aliases do not
          establish a verified match to a study atlas entity.
        </p>
        <Link className="il" href={`/atlas?search=${encodeURIComponent(record.name)}`}>
          Find related study atlas entries
        </Link>
        <section className="atlas-section">
          <h2>Source details</h2>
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
        </section>
        <section className="atlas-section">
          <h2>Verified name meaning</h2>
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
            <p>No verified personal-name meaning in this catalog.</p>
          )}
        </section>
        <section className="atlas-section">
          <h2>Passages from the source</h2>
          {references.length ? (
            <PassageLinks references={references} />
          ) : (
            <p>No passage references supplied.</p>
          )}
        </section>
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
