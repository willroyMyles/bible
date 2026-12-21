import { Link } from '@adonisjs/inertia/react'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import { atlasHref, PassageContext, Sources, Timeline } from '~/components/atlas_shared'
import AtlasMap from '~/components/atlas_map'
import type { OpenBiblePlace } from '../../shared/openbible_geocoding'
import type {
  AtlasContext,
  AtlasEntity,
  AtlasEvent,
  AtlasJourney,
  AtlasSource,
  AtlasSummary,
} from '../../shared/study_atlas'

type Props = {
  pagination: { page: number; perPage: number; total: number; totalPages: number }
  stats: { entries: number; people: number; places: number; events: number }
  entries: AtlasSummary[]
  entities: AtlasSummary[]
  search: string
  kind: string
  kinds: string[]
  view: string
  context: AtlasContext
  inPassage: boolean
  places: AtlasEntity[]
  openBiblePlaces: OpenBiblePlace[]
  journeys: AtlasJourney[]
  events: AtlasEvent[]
  sources: AtlasSource[]
  version: string
}
export default function Atlas(props: Props) {
  const { entries, search, kind, kinds, view, context, inPassage } = props
  const viewHref = (next: string) =>
    `${atlasHref('', context, next)}${inPassage ? '&scope=passage' : ''}`
  const pageHref = (page: number) => {
    const params = new URLSearchParams({ view, page: String(page) })
    if (search) params.set('search', search)
    if (kind) params.set('kind', kind)
    if (context) params.set('passage', context.reference)
    if (context?.translation) params.set('translation', context.translation)
    if (inPassage) params.set('scope', 'passage')
    return `/atlas?${params}`
  }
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
          <Link href="/timeline">Lifespans &amp; reigns</Link>
          <a href={`/atlas-3d/${context ? `?ref=${encodeURIComponent(context.reference)}` : ''}`}>
            3D atlas
          </a>
        </nav>
        <p className="atlas-coverage">
          {props.stats.entries.toLocaleString()} entries · {props.stats.people.toLocaleString()}{' '}
          people · {props.stats.places.toLocaleString()} places ·{' '}
          {props.stats.events.toLocaleString()} events. Explore KJV passage links, family
          connections, and Easton’s dictionary with Theographic metadata.
        </p>
        <form
          className="atlas-controls"
          action="/atlas"
          method="get"
          role="search"
          aria-label="Search study atlas"
        >
          <input type="hidden" name="view" value={view} />
          {context?.translation && (
            <input type="hidden" name="translation" value={context.translation} />
          )}
          {context && <input type="hidden" name="passage" value={context.reference} />}
          {view !== 'timeline' && (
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
                <option value="all">All atlas content</option>
                <option value="passage">Linked to {context.label}</option>
              </select>
            </label>
          )}
          {(view !== 'timeline' || context) && (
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
              {props.pagination.total.toLocaleString()}{' '}
              {props.pagination.total === 1 ? 'entry' : 'entries'} · Page {props.pagination.page} of{' '}
              {props.pagination.totalPages}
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
                <h2>No entries match</h2>
                <p>
                  Try another name or alias, clear the type filter, or browse all atlas content.
                </p>
                <Link className="il" href={atlasHref('', context)}>
                  Browse all entries
                </Link>
              </div>
            )}
            {props.pagination.totalPages > 1 && (
              <nav className="atlas-controls" aria-label="Entry pages">
                {props.pagination.page > 1 && (
                  <Link className="btn btn--secondary" href={pageHref(props.pagination.page - 1)}>
                    Previous page
                  </Link>
                )}
                {props.pagination.page < props.pagination.totalPages && (
                  <Link className="btn btn--secondary" href={pageHref(props.pagination.page + 1)}>
                    Next page
                  </Link>
                )}
              </nav>
            )}
          </section>
        )}
        {view === 'map' && (
          <AtlasMap
            key={`${search}:${context?.reference}:${inPassage}`}
            openBiblePlaces={props.openBiblePlaces}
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
            Catalog version {props.version}. Original editorial entries are enriched with
            Theographic JSON records and source-linked Easton’s dictionary articles. Imported
            relationships are source claims; chronology is shown in its own model. Coverage and
            source tagging may be incomplete. BibleAsk identities remain separate. The adapted
            Theographic catalog is licensed CC BY-SA 4.0.
          </p>
          <p>
            <a className="il" href="/licenses/theographic.txt">
              Theographic license
            </a>{' '}
            ·{' '}
            <a
              className="il"
              href="https://github.com/robertrouse/theographic-bible-metadata/blob/8100f4704f1284e179e01011f3b062f7d7ec6788/data-quality/issues.yaml"
            >
              Known source issues
            </a>
          </p>
          <Sources sources={props.sources} />
        </details>
      </div>
    </Page>
  )
}
Atlas.layout = [AppLayout]
