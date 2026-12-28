import { formatNumber } from '../../shared/format_number.js'
import { Link } from '@adonisjs/inertia/react'
import ReferenceModal, { referenceHref } from '~/components/reference_modal'
import { useState } from 'react'
import FamilyGraph from '~/components/atlas_family_graph'
import type {
  AtlasContext,
  AtlasSource,
  AtlasSummary,
  AtlasEvent,
  AtlasRelationship,
} from '../../shared/study_atlas'

export function atlasHref(id = '', context: AtlasContext = null, view = '') {
  const params = new URLSearchParams()
  if (context) params.set('passage', context.reference)
  if (context?.translation) params.set('translation', context.translation)
  if (view) params.set('view', view)
  return `/atlas${id ? `/${id}` : ''}${params.size ? `?${params}` : ''}`
}
export function PassageContext({ context }: { context: AtlasContext }) {
  return context ? (
    <aside className="atlas-context" aria-label="Active study passage">
      <span>
        Studying <strong>{context.label}</strong> · KJV
      </span>
      <Link className="il" href={context.href}>
        Return to {context.label}
      </Link>
    </aside>
  ) : null
}
export function PassageLinks({ references }: { references: string[] }) {
  const [visible, setVisible] = useState(12)
  const [reference, setReference] = useState<string | null>(null)
  return (
    <>
      <div className="atlas-passages">
        {references.slice(0, visible).map((ref) => (
          <a
            key={ref}
            href={referenceHref(ref)}
            className="il"
            aria-haspopup="dialog"
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              setReference(ref)
            }}
          >
            {ref}
          </a>
        ))}
      </div>
      {visible < references.length && (
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => setVisible((count) => count + 24)}
        >
          Show more passages ({formatNumber(references.length - visible)} remaining)
        </button>
      )}
      {!references.length && <p className="atlas-muted">No KJV passages linked by this source.</p>}
      {reference && (
        <ReferenceModal key={reference} reference={reference} onClose={() => setReference(null)} />
      )}
    </>
  )
}
export function Sources({ sources }: { sources: AtlasSource[] }) {
  return (
    <section className="atlas-section" aria-label="Sources and attribution">
      <h2>Sources & attribution</h2>
      <ul className="atlas-source-list">
        {sources.map((source) => (
          <li key={source.id}>
            <a href={source.url} className="il" target="_blank" rel="noreferrer">
              {source.title}
            </a>
            <p>{source.attribution}</p>
            <p className="atlas-muted">{source.usage}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
export function EntityLink({
  id,
  entities,
  context,
}: {
  id: string
  entities: AtlasSummary[]
  context: AtlasContext
}) {
  const entry = entities.find((item) => item.id === id)
  return entry ? (
    <Link className="il" href={atlasHref(id, context)}>
      {entry.name}
      <span className="sr-only"> — {entry.qualifier}</span>
    </Link>
  ) : null
}
export function Timeline({
  events,
  entities,
  context,
  sources,
}: {
  events: AtlasEvent[]
  entities: AtlasSummary[]
  context: AtlasContext
  sources: AtlasSource[]
}) {
  const [model, setModel] = useState<AtlasEvent['model']>(
    events.some((event) => event.model === 'narrative')
      ? 'narrative'
      : events.some((event) => event.model === 'theographic')
        ? 'theographic'
        : 'historical'
  )
  const [limit, setLimit] = useState(30)
  const [query, setQuery] = useState('')
  const selected = events
    .filter(
      (event) =>
        event.model === model &&
        `${event.title} ${event.description} ${event.references.join(' ')}`
          .toLocaleLowerCase()
          .includes(query.trim().toLocaleLowerCase())
    )
    .sort((a, b) => a.order - b.order)
  return (
    <section className="atlas-section">
      <h2>Timeline</h2>
      <div className="atlas-controls">
        <label className="field atlas-search">
          Search timeline
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setLimit(30)
            }}
            placeholder="Event or passage"
          />
        </label>
        <label className="field">
          Chronology model
          <select
            value={model}
            onChange={(event) => {
              setModel(event.target.value as typeof model)
              setLimit(30)
            }}
          >
            <option value="narrative">Biblical narrative order</option>
            <option value="historical">Historical dates & rulers</option>
            <option value="theographic">Theographic chronology</option>
          </select>
        </label>
      </div>
      <p className="atlas-muted">
        {model === 'narrative'
          ? 'Editorial sequence of the cited KJV narratives. Spacing does not measure elapsed time, and no absolute dates are assigned.'
          : model === 'theographic'
            ? 'Dates follow Theographic’s Jones chronology (Acts: Todd Atwood), not a historical consensus. Known source issues are shown per event. Source coverage is incomplete.'
            : 'Selected historical anchors, attributed individually below. Disputed years are shown as alternatives. These dates do not establish a complete biblical chronology.'}
      </p>
      <p className="atlas-muted" role="status">
        {formatNumber(selected.length)} events
      </p>
      {selected.length ? (
        <ol className="atlas-timeline">
          {selected.slice(0, limit).map((event) => (
            <li key={event.id}>
              <p className="atlas-date">
                {event.date.replace(/\b\d{4,}\b/g, (year) => formatNumber(Number(year)))}
              </p>
              <h3>{event.title}</h3>
              <p>{event.description}</p>
              {event.warnings?.map((warning) => (
                <p className="atlas-muted" key={warning}>
                  Source note: {warning}
                </p>
              ))}
              <div className="atlas-passages">
                {event.entities.map((id) => (
                  <EntityLink key={id} id={id} entities={entities} context={context} />
                ))}
              </div>
              <PassageLinks references={event.references} />
              <p className="atlas-muted">
                Sources:{' '}
                {event.sources.map((id, index) => {
                  const source = sources.find((item) => item.id === id)!
                  return (
                    <span key={id}>
                      {index > 0 && ' · '}
                      <a className="il" href={source.url} target="_blank" rel="noreferrer">
                        {source.title}
                      </a>
                    </span>
                  )
                })}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="atlas-empty">
          No events in this chronology model for this selection. Try the other model or browse the
          full timeline.
        </p>
      )}
      {selected.length > limit && (
        <button
          className="btn btn--secondary"
          type="button"
          onClick={() => setLimit((value) => value + 30)}
        >
          Show more events
        </button>
      )}
    </section>
  )
}
export function FamilyTree({
  relations,
  entities,
  context,
}: {
  relations: AtlasRelationship[]
  entities: AtlasSummary[]
  context: AtlasContext
}) {
  const family = relations.filter((relation) => relation.family)
  if (!family.length)
    return <p className="atlas-muted">No family relationships linked for this entry.</p>
  return (
    <section className="atlas-section">
      <h2>Family connections</h2>
      <p className="atlas-muted">
        Immediate family connections. Dashed branches identify qualified or source-supplied
        relationships. Imported passage links are mentions of the people, not independent
        verification of their relationship.
      </p>
      {new Set(family.flatMap((relation) => [relation.from, relation.to])).size <= 12 && (
        <FamilyGraph relations={family} entities={entities} />
      )}
      <div className="atlas-family" aria-label="Family tree with passage citations">
        {family.map((relation) => (
          <div
            className="atlas-family__branch"
            key={`${relation.from}-${relation.to}-${relation.label}`}
          >
            <div className="atlas-family__pair" data-qualified={relation.certainty === 'qualified'}>
              <EntityLink id={relation.from} entities={entities} context={context} />
              <span className="atlas-family__edge">{relation.label} →</span>
              <EntityLink id={relation.to} entities={entities} context={context} />
            </div>
            {relation.note && <p>{relation.note}</p>}
            <PassageLinks references={relation.references} />
          </div>
        ))}
      </div>
    </section>
  )
}
