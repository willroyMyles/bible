import { recordActivity, useLocalSearchActivity } from '~/hooks/use_activity'
import { useOffline } from '~/hooks/use_offline'
import { router } from '@inertiajs/react'
import { useMemo, useState } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { GitFork, Network, ArrowUp, RotateCcw } from 'lucide-react'
import Page from '~/components/page'
import FamilyTreeCanvas from '~/components/family_tree_canvas'
import AppLayout from '~/layouts/app'
import {
  familyBranch,
  layoutFamily,
  type FamilyPerson,
  type FamilyPersonDetails,
} from '../../shared/family_tree.js'
import '~/css/family_tree.css'

export default function FamilyTree({
  people,
  view,
  person: initialPerson,
  root: initialRoot,
  search: initialSearch,
}: {
  people: FamilyPersonDetails[]
  view: string
  person: string
  root: string | null
  search: string
}) {
  const [rootId, setRootId] = useState(initialRoot ?? initialPerson)
  const [selectedId, setSelectedId] = useState(initialPerson)
  const [generations, setGenerations] = useState(4)
  const [search, setSearch] = useState(initialSearch)
  const offline = useOffline()
  const [resetVersion, setResetVersion] = useState(0)
  const byId = useMemo(() => new Map(people.map((person) => [person.id, person])), [people])
  const { root, visible } = useMemo(
    () => familyBranch(people, rootId, generations),
    [people, rootId, generations]
  )
  const graph = useMemo(() => layoutFamily(visible, view === 'graph'), [visible, view])
  const viewKey = `${view}-${rootId}-${generations}-${resetVersion}`
  const totalGenerations = Math.max(...people.map((person) => person.generation)) + 1
  const positions = new Map(graph.points.map((point) => [point.person.id, point]))
  const selected = byId.get(selectedId)!
  const matches = search.trim()
    ? people.filter((person) => person.name.toLowerCase().includes(search.trim().toLowerCase()))
    : []
  useLocalSearchActivity(search, matches.length)
  const ancestors: FamilyPerson[] = []
  let ancestor = root.parentId ? byId.get(root.parentId) : undefined
  while (ancestor) {
    ancestors.unshift(ancestor)
    ancestor = ancestor.parentId ? byId.get(ancestor.parentId) : undefined
  }
  const treeHref = (mode: string, person = selectedId, branch = rootId) =>
    '/family-tree?' + new URLSearchParams({ view: mode, person, root: branch })
  function remember(person: string, branch: string) {
    router.replace({
      url: treeHref(view, person, branch),
      props: (props) => ({ ...props, person, root: branch, search: '' }),
      preserveState: true,
      preserveScroll: true,
    })
  }
  function select(id: string) {
    remember(id, rootId)
    setSelectedId(id)
    void recordActivity({ event: 'familySelections', unique: { kind: 'family', id } })
  }
  function explore(id: string) {
    void recordActivity({ event: 'familyBranches', unique: { kind: 'family', id } })
    remember(id, id)
    setRootId(id)
    setSelectedId(id)
    setSearch('')
    setResetVersion((version) => version + 1)
  }

  return (
    <Page
      title="Family tree"
      description="Follow the generations, from Adam through the families of the Bible."
    >
      <div className="family-page">
        <nav className="reference-tabs" aria-label="Family tree views">
          <Link
            href={treeHref('fan')}
            preserveState
            preserveScroll
            aria-current={view === 'fan' ? 'page' : undefined}
          >
            <GitFork size={16} aria-hidden="true" /> Fan-out tree
          </Link>
          <Link
            href={treeHref('graph')}
            preserveState
            preserveScroll
            aria-current={view === 'graph' ? 'page' : undefined}
          >
            <Network size={16} aria-hidden="true" /> Graphical view
          </Link>
          {!offline && <Link href="/timeline">Chronological timeline</Link>}
        </nav>

        <div className="family-controls atlas-controls">
          <label className="field family-search">
            Find a person
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search all ${people.length.toLocaleString('en-US')} entries…`}
              maxLength={100}
              aria-controls="family-search-results"
            />
          </label>
          <label className="field">
            Generations to show
            <select
              value={Number.isFinite(generations) ? generations : 'all'}
              onChange={(event) =>
                setGenerations(event.target.value === 'all' ? Infinity : Number(event.target.value))
              }
            >
              <option value="all">All generations</option>
              {Array.from({ length: totalGenerations }, (_, index) => index + 1).map((count) => (
                <option key={count} value={count}>
                  {count} {count === 1 ? 'generation' : 'generations'}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              explore(people[0].id)
              setGenerations(4)
            }}
          >
            <RotateCcw size={14} aria-hidden="true" /> Reset tree
          </button>
        </div>
        {search.trim() && (
          <section
            className="family-results"
            id="family-search-results"
            aria-label="Search results"
          >
            <p role="status">
              {matches.length ? (
                <>
                  {matches.length} matching {matches.length === 1 ? 'entry' : 'entries'}
                  {matches.length > 40 && ' · showing the first 40, refine your search for more'}
                </>
              ) : (
                <>
                  No names found. This tree covers only some people in the Bible. Try another
                  spelling or{' '}
                  {offline ? (
                    'reconnect to search the study atlas.'
                  ) : (
                    <Link
                      className="il"
                      href={'/atlas?search=' + encodeURIComponent(search.trim())}
                    >
                      search the study atlas for “
                      <bdi style={{ overflowWrap: 'anywhere' }}>{search.trim()}</bdi>”
                    </Link>
                  )}
                </>
              )}
            </p>
            <ul>
              {matches.slice(0, 40).map((person) => (
                <li key={person.id}>
                  <button type="button" onClick={() => explore(person.id)}>
                    <strong>{person.name}</strong>
                    <span>
                      {person.parentId ? `Under ${byId.get(person.parentId)!.name} · ` : ''}
                      Generation {person.generation + 1}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="family-shortcuts" aria-label="Start with a family">
          <span>Start with</span>
          {['Adam', 'Noah', 'Abram/Abraham', 'Jacob/Israel', 'David'].map((name) => {
            const person = people.find((entry) => entry.name === name)
            return (
              person && (
                <button
                  key={name}
                  type="button"
                  aria-pressed={root.id === person.id}
                  onClick={() => explore(person.id)}
                >
                  {name}
                </button>
              )
            )
          })}
        </div>

        <div className="family-workspace">
          <section
            className="family-diagram"
            aria-label={view === 'graph' ? 'Radial family graph' : 'Fan-out family tree'}
          >
            <FamilyTreeCanvas
              key={viewKey}
              width={graph.width}
              height={graph.height}
              radial={view === 'graph'}
              heading={
                <div>
                  <h2>{root.name}’s family</h2>
                  <p>
                    {visible.length.toLocaleString('en-US')} entries shown ·{' '}
                    {view === 'graph'
                      ? 'Generations radiate from the center'
                      : 'Generations branch from left to right'}
                  </p>
                </div>
              }
              trail={
                !!ancestors.length && (
                  <nav className="family-ancestors" aria-label="Ancestor trail">
                    <ArrowUp size={14} aria-hidden="true" />
                    {ancestors.length > 4 && (
                      <>
                        <button type="button" onClick={() => explore(people[0].id)}>
                          Adam
                        </button>
                        <span>…</span>
                      </>
                    )}
                    {ancestors.slice(-4).map((person) => (
                      <button type="button" key={person.id} onClick={() => explore(person.id)}>
                        {person.name}
                      </button>
                    ))}
                    <span aria-current="location">{root.name}</span>
                  </nav>
                )
              }
            >
              {graph.points.map(({ person, x, y }) => {
                const parent = person.parentId && positions.get(person.parentId)
                if (!parent) return null
                return (
                  <path
                    key={person.id}
                    className={`family-edge ${person.sourceClass.includes('messianicLine') ? 'family-edge--lineage' : ''}`}
                    d={
                      view === 'graph'
                        ? `M ${parent.x} ${parent.y} L ${x} ${y}`
                        : `M ${parent.x + 78} ${parent.y} C ${parent.x + 110} ${parent.y}, ${x - 110} ${y}, ${x - 78} ${y}`
                    }
                  />
                )
              })}
              {graph.points.map(({ person, x, y }) => (
                <g
                  key={person.id}
                  transform={`translate(${x}, ${y})`}
                  data-x={x}
                  data-y={y}
                  role="button"
                  tabIndex={0}
                  aria-label={`Select ${person.name}`}
                  aria-pressed={selected.id === person.id}
                  className={`family-node ${selected.id === person.id ? 'family-node--selected' : ''}`}
                  onClick={() => select(person.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      select(person.id)
                    }
                  }}
                >
                  <title>
                    {person.name}
                    {person.parentId ? `, under ${byId.get(person.parentId)!.name}` : ''}
                  </title>
                  <rect x="-78" y="-26" width="156" height="52" rx="8" />
                  <text textAnchor="middle" y="-3">
                    {person.name.length > 20 ? `${person.name.slice(0, 18)}…` : person.name}
                  </text>
                  <text textAnchor="middle" y="15" className="family-node__meta">
                    {person.childIds.length
                      ? `${person.childIds.length} ${person.childIds.length === 1 ? 'child' : 'children'}`
                      : 'No children listed'}
                    {person.sourceClass.includes('messianicLine') ? ' · M' : ''}
                  </text>
                </g>
              ))}
            </FamilyTreeCanvas>
            <div className="family-diagram__footer">
              <p id="family-instructions">
                Drag to pan. Scroll or pinch to zoom; Shift-scroll pans sideways. Select a name for
                details. Use arrow keys to pan, + / − to zoom, and 0 to fit.
              </p>
              <span className="family-legend">M / solid dark line: source’s messianic lineage</span>
            </div>
          </section>

          <aside className="family-details" aria-label="Person details" aria-live="polite">
            <p className="family-muted">Generation {selected.generation + 1} from Adam</p>
            <h2>{selected.name}</h2>
            <p className="family-muted">
              Search by name ·{' '}
              <Link
                className="il"
                href={'/atlas?search=' + encodeURIComponent(selected.name.split('/').at(-1)!)}
              >
                Study atlas
              </Link>{' '}
              ·{' '}
              <Link
                className="il"
                href={'/names?search=' + encodeURIComponent(selected.name.split('/').at(-1)!)}
              >
                Names
              </Link>
            </p>
            {selected.sourceClass.includes('messianicLine') && (
              <p className="family-lineage-label">Messianic lineage in source</p>
            )}
            <div className="family-fact">
              <h3>Name meaning</h3>
              {selected.nameMeanings.length ? (
                selected.nameMeanings.map((meaning) => (
                  <div key={meaning.name}>
                    <p>
                      {meaning.name !== selected.name && <strong>{meaning.name}: </strong>}
                      {meaning.text}
                    </p>
                    <p className="family-muted">
                      {meaning.sources.map((url, index) => (
                        <span key={url}>
                          {index > 0 && ' · '}
                          <a className="il" href={url} target="_blank" rel="noreferrer">
                            {index === 0 ? 'Behind the Name' : `Related entry ${index}`}
                          </a>
                        </span>
                      ))}
                    </p>
                  </div>
                ))
              ) : (
                <p className="family-muted">No verified name meaning available.</p>
              )}
            </div>
            <p className="family-detail-text">
              {selected.detail || 'No additional notes in the source.'}
            </p>
            {selected.spouse && (
              <div className="family-fact">
                <h3>Spouse in source</h3>
                <p>{selected.spouse}</p>
              </div>
            )}
            {(selected.birth || selected.death || selected.age) && (
              <div className="family-fact">
                <h3>Source chronology</h3>
                <dl>
                  {selected.birth && (
                    <div>
                      <dt>Birth</dt>
                      <dd>{selected.birth}</dd>
                    </div>
                  )}
                  {selected.death && (
                    <div>
                      <dt>Death</dt>
                      <dd>{selected.death}</dd>
                    </div>
                  )}
                  {selected.age && (
                    <div>
                      <dt>Age</dt>
                      <dd>{selected.age}</dd>
                    </div>
                  )}
                </dl>
                <p className="family-muted">Values as supplied in the family tree.</p>
              </div>
            )}
            {selected.parentId && (
              <div className="family-fact">
                <h3>Parent in tree</h3>
                <button
                  className="family-text-button"
                  type="button"
                  onClick={() => explore(selected.parentId!)}
                >
                  {byId.get(selected.parentId)!.name}
                </button>
              </div>
            )}
            <div className="family-fact">
              <h3>Children in tree · {selected.childIds.length}</h3>
              {selected.childIds.length ? (
                <ul className="family-children">
                  {selected.childIds.map((id) => (
                    <li key={id}>
                      <button
                        className="family-text-button"
                        type="button"
                        onClick={() => explore(id)}
                      >
                        {byId.get(id)!.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="family-muted">No children listed in this source.</p>
              )}
            </div>
            {selected.childIds.length > 0 && (
              <button
                type="button"
                className="btn btn--primary btn--block"
                onClick={() => explore(selected.id)}
              >
                Explore descendants
              </button>
            )}
          </aside>
        </div>
        <details className="family-source">
          <summary>
            About this family tree · {people.length.toLocaleString('en-US')} entries
          </summary>
          <p>
            Drawn from the supplied family-tree.json, including its collapsed branches. Repeated
            names remain separate entries. Connections and messianic-line labels follow the source
            hierarchy; they do not resolve differences between biblical genealogies. Dates and ages
            are displayed as supplied, without imposing a chronology model.
          </p>
        </details>
      </div>
    </Page>
  )
}
FamilyTree.layout = [AppLayout]
