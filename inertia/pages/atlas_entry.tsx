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
  const sourceIds = new Set([...entry.sources, ...events.flatMap((event) => event.sources)])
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
        {entry.article.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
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
            Selected KJV passages. Open a chapter preview without leaving this entry.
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
                  <li key={`${relation.from}-${relation.to}`}>
                    <EntityLink id={relation.from} entities={entities} context={context} />{' '}
                    {relation.label.toLowerCase()}{' '}
                    <EntityLink id={relation.to} entities={entities} context={context} />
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
