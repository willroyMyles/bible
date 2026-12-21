import { Link } from '@adonisjs/inertia/react'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import {
  atlasHref,
  EntityLink,
  FamilyTree,
  PassageContext,
  PassageLinks,
  Sources,
  Timeline,
} from '~/components/atlas_shared'
import type {
  AtlasContext,
  AtlasEntity,
  AtlasEvent,
  AtlasRelationship,
  AtlasSource,
  AtlasSummary,
} from '../../shared/study_atlas'

type Props = {
  entry: AtlasEntity
  context: AtlasContext
  relationships: AtlasRelationship[]
  family: AtlasRelationship[]
  events: AtlasEvent[]
  sources: AtlasSource[]
  entities: AtlasSummary[]
  sameName: AtlasSummary[]
}
export default function AtlasEntry({
  entry,
  context,
  relationships,
  family,
  events,
  sources,
  entities,
  sameName,
}: Props) {
  const sourceIds = new Set([
    ...entry.sources,
    ...events.flatMap((event) => event.sources),
    ...relationships.flatMap((relation) => relation.sources ?? []),
  ])
  return (
    <Page
      title={entry.name}
      description={`${entry.qualifier} · ${entry.kind}`}
      actions={
        <Link className="btn btn--secondary" href={atlasHref('', context)}>
          Study atlas
        </Link>
      }
    >
      <article className="atlas atlas-article">
        <PassageContext context={context} />
        <p className="atlas-lead">{entry.summary}</p>
        {entry.kind === 'person' && (
          <p>
            Search by name ·{' '}
            <Link className="il" href={'/family-tree?search=' + encodeURIComponent(entry.name)}>
              Family tree
            </Link>{' '}
            ·{' '}
            <Link className="il" href={'/names?search=' + encodeURIComponent(entry.name)}>
              Names
            </Link>
          </p>
        )}
        {entry.article.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        {entry.sourceRecord && (
          <aside className="atlas-section">
            <h2>Theographic record</h2>
            <a className="il" href={entry.sourceRecord.url} target="_blank" rel="noreferrer">
              Source: {entry.sourceRecord.slug}
            </a>
            <p className="atlas-muted">
              Source record {entry.sourceRecord.id}. Imported data may contain incomplete or
              disputed identifications.
            </p>
            {!!entry.alternateNames?.length && (
              <p>Names & titles in source: {entry.alternateNames.join(', ')}</p>
            )}
            {!!entry.groups?.length && <p>Groups: {entry.groups.join(', ')}</p>}
            {entry.warnings?.map((warning) => (
              <p key={warning}>Source note: {warning}</p>
            ))}
          </aside>
        )}
        {!!entry.dictionary?.length && (
          <details className="atlas-section">
            <summary>Easton’s dictionary</summary>
            <p className="atlas-muted">
              M. G. Easton, 1897, via CCEL and Theographic. Historical wording and interpretations
              are retained; linked articles may discuss several namesakes.
            </p>
            {entry.dictionary
              .flatMap((text) => text.split(/\n\s*\n/))
              .map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
          </details>
        )}
        {sameName.length > 0 && (
          <aside className="atlas-section">
            <h2>Distinguish this entry</h2>
            <p>Shared names do not establish a shared identity.</p>
            <ul>
              {sameName.map((item) => (
                <li key={item.id}>
                  <Link className="il" href={atlasHref(item.id, context)}>
                    {item.name} — {item.qualifier}
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
        {entry.aliases.length > 0 && (
          <section className="atlas-section">
            <h2>Verified aliases</h2>
            {entry.aliases.map((alias) => (
              <div key={alias.name}>
                <strong>{alias.name}</strong>
                <PassageLinks references={[alias.reference]} />
              </div>
            ))}
          </section>
        )}
        <section className="atlas-section">
          <h2>Read in context</h2>
          <p className="atlas-muted">
            Linked KJV passages. Open a chapter preview without leaving this entry.
          </p>
          <PassageLinks references={entry.references} />
        </section>
        {entry.kind === 'person' && (
          <FamilyTree relations={family} entities={entities} context={context} />
        )}
        {relationships.some((relation) => !relation.family) && (
          <section className="atlas-section">
            <h2>Places & connections</h2>
            <ul className="atlas-source-list">
              {relationships
                .filter((relation) => !relation.family)
                .map((relation) => (
                  <li key={`${relation.from}-${relation.to}-${relation.label}`}>
                    <EntityLink id={relation.from} entities={entities} context={context} />{' '}
                    {relation.label.toLowerCase()}{' '}
                    <EntityLink id={relation.to} entities={entities} context={context} />
                    {relation.note && <p className="atlas-muted">{relation.note}</p>}
                    <PassageLinks references={relation.references} />
                  </li>
                ))}
            </ul>
          </section>
        )}
        {entry.location && (
          <section className="atlas-section">
            <h2>Location</h2>
            <p>
              <strong>
                {entry.location.confidence[0].toUpperCase() + entry.location.confidence.slice(1)}
              </strong>{' '}
              · Modern name: {entry.location.modernName}
            </p>
            <p>{entry.location.note}</p>
            {entry.location.coordinates && (
              <p>
                {entry.location.coordinates[0]}°N, {entry.location.coordinates[1]}°E ·{' '}
                <a className="il" href={entry.location.source} target="_blank" rel="noreferrer">
                  Coordinate source
                </a>
              </p>
            )}
            <Link className="il" href={atlasHref('', context, 'map')}>
              Explore maps & journeys
            </Link>
          </section>
        )}
        {events.length > 0 && (
          <Timeline
            key={entry.id}
            events={events}
            entities={entities}
            context={context}
            sources={sources}
          />
        )}
        <Sources sources={sources.filter((source) => sourceIds.has(source.id))} />
      </article>
    </Page>
  )
}
AtlasEntry.layout = [AppLayout]
