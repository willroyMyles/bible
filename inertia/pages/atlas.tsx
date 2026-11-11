import { Link } from '@adonisjs/inertia/react'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import { atlasHref, PassageContext, Sources, Timeline } from '~/components/atlas_shared'
import AtlasMap from '~/components/atlas_map'
import type {
  AtlasContext,
  AtlasEntity,
  AtlasEvent,
  AtlasJourney,
  AtlasSource,
  AtlasSummary,
} from '../../shared/study_atlas'

type Props = {
  entries: AtlasSummary[]
  entities: AtlasSummary[]
  search: string
  kind: string
  kinds: string[]
  view: string
  context: AtlasContext
  inPassage: boolean
  places: AtlasEntity[]
  journeys: AtlasJourney[]
  events: AtlasEvent[]
  sources: AtlasSource[]
  version: string
}
export default function Atlas(props: Props) {
  const { entries, search, kind, kinds, view, context, inPassage } = props
  const viewHref = (next: string) =>
    `${atlasHref('', context, next)}${inPassage ? '&scope=passage' : ''}`
  return (
    <Page
      title="Study atlas"
      description="People, places, and the world behind the passage."
      actions={
        <Link className="btn btn--secondary" href="/names">
          Names library
        </Link>
      }
    >
      <div className="atlas">
        <PassageContext context={context} />
        <nav className="atlas-tabs" aria-label="Study atlas views">
          {[
            ['entries', 'Dictionary & people'],
            ['map', 'Maps & journeys'],
            ['timeline', 'Timeline'],
          ].map(([value, label]) => (
            <Link
              key={value}
              href={viewHref(value)}
              aria-current={view === value ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <p className="atlas-coverage">
          A curated starter collection: 28 entries, with selected passages and connections. Missing
          coverage means “not yet reviewed,” not “absent from the Bible.”
        </p>
        <form
          className="atlas-controls"
          action="/atlas"
          method="get"
          role="search"
          aria-label="Search study atlas"
        >
          <input type="hidden" name="view" value={view} />
          {context && <input type="hidden" name="passage" value={context.reference} />}
          {view === 'entries' && (
            <>
              <label className="field atlas-search">
                Search entries
                <input
                  key={search}
                  type="search"
                  name="search"
                  defaultValue={search}
                  placeholder="Name, alias, place, or term"
                  maxLength={200}
                />
              </label>
              <label className="field">
                Entry type
                <select key={kind} name="kind" defaultValue={kind}>
                  <option value="">All types</option>
                  {kinds.map((item) => (
                    <option key={item} value={item}>
                      {item[0].toUpperCase() + item.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {context && (
            <label className="field">
              Coverage
              <select
                key={String(inPassage)}
                name="scope"
                defaultValue={inPassage ? 'passage' : 'all'}
              >
                <option value="all">All reviewed content</option>
                <option value="passage">Linked to {context.label}</option>
              </select>
            </label>
          )}
          {(view === 'entries' || context) && (
            <button className="btn btn--primary" type="submit">
              Apply
            </button>
          )}
          {(search || kind || inPassage) && (
            <Link className="btn btn--secondary" href={atlasHref('', context, view)}>
              Reset filters
            </Link>
          )}
        </form>
        {view === 'entries' && (
          <section aria-label="Dictionary entries">
            <p className="atlas-muted" role="status">
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
            </p>
            {entries.length ? (
              <ul className="atlas-entry-list">
                {entries.map((entry) => (
                  <li key={entry.id}>
                    <div>
                      <Link href={atlasHref(entry.id, context)} className="atlas-entry-name">
                        {entry.name}
                      </Link>
                      <p className="atlas-muted">
                        {entry.qualifier} · {entry.kind}
                      </p>
                    </div>
                    <p>{entry.summary}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="atlas-empty">
                <h2>No reviewed entries match</h2>
                <p>
                  Try another name or alias, clear the type filter, or browse all reviewed content.
                </p>
                <Link className="il" href={atlasHref('', context)}>
                  Browse all entries
                </Link>
              </div>
            )}
          </section>
        )}
        {view === 'map' && (
          <AtlasMap
            places={props.places}
            journeys={props.journeys}
            events={props.events}
            entities={props.entities}
            context={context}
          />
        )}
        {view === 'timeline' && (
          <Timeline
            events={props.events}
            entities={props.entities}
            context={context}
            sources={props.sources}
          />
        )}
        <details className="atlas-provenance">
          <summary>About this collection & sources</summary>
          <p>
            Catalog version {props.version}. Original editorial summaries based on cited KJV
            passages. Family links describe the cited narratives. Names from BibleAsk retain
            separate identities and are never matched automatically by spelling. No Theographic
            material has been imported.
          </p>
          <Sources sources={props.sources} />
        </details>
      </div>
    </Page>
  )
}
Atlas.layout = [AppLayout]
