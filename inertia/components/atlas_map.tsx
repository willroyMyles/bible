import { formatNumber } from '../../shared/format_number.js'
import { useMemo, useRef, useState } from 'react'
import { useRemember } from '@inertiajs/react'
import AtlasBasemap, { type AtlasMarker } from '~/components/atlas_basemap'
import {
  candidateLabel,
  inAtlasRegion,
  type OpenBiblePlace,
} from '../../shared/openbible_geocoding.js'
import type {
  AtlasContext,
  AtlasEntity,
  AtlasJourney,
  AtlasEvent,
  AtlasSummary,
} from '../../shared/study_atlas'
import { atlasHref, EntityLink, PassageLinks } from '~/components/atlas_shared'
import { Link } from '@adonisjs/inertia/react'

export default function AtlasMap({
  places,
  openBiblePlaces,
  journeys,
  events,
  entities,
  context,
}: {
  places: AtlasEntity[]
  openBiblePlaces: OpenBiblePlace[]
  journeys: AtlasJourney[]
  events: AtlasEvent[]
  entities: AtlasSummary[]
  context: AtlasContext
}) {
  const [filters, setFilters] = useRemember(
    {
      journeyId: '',
      eventId: '',
      region: 'all',
      showBible: true,
      showStudy: false,
      alternatives: false,
    },
    'atlas.filters'
  )
  const { journeyId, eventId, region, showBible, showStudy, alternatives } = filters
  const focusStop = useRef<(id: string) => void>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [visibleBible, setVisibleBible] = useState(30)
  const [visiblePlaces, setVisiblePlaces] = useState(30)
  const [visibleUnlocated, setVisibleUnlocated] = useState(20)
  const journey = journeys.find((item) => item.id === journeyId)
  const event = events.find((item) => item.id === eventId)
  const narrative = !!(journey || event)
  const plotted = useMemo(
    () =>
      places.filter((place) => {
        const point = place.location?.coordinates
        return (
          point &&
          (showStudy || narrative) &&
          (!journey || journey.stops.includes(place.id)) &&
          (!event || event.entities.includes(place.id)) &&
          inAtlasRegion(point, region)
        )
      }),
    [places, showStudy, narrative, journey, event, region]
  )
  const unlocated = places.filter(
    (place) =>
      !place.location?.coordinates &&
      (!event || event.entities.includes(place.id)) &&
      (!journey || journey.stops.includes(place.id))
  )
  const bibleLocations = useMemo(
    () =>
      !showBible || narrative
        ? []
        : openBiblePlaces.flatMap((place) =>
            (alternatives ? place.candidates : place.candidates.slice(0, 1))
              .filter((candidate) => inAtlasRegion(candidate.coordinates, region))
              .map((candidate) => ({ place, candidate, id: `${place.id}:${candidate.id}` }))
          ),
    [openBiblePlaces, alternatives, region, showBible, narrative]
  )
  const selected = bibleLocations.find((location) => location.id === selectedId)
  const markers = useMemo<AtlasMarker[]>(
    () => [
      ...bibleLocations.map(({ place, candidate, id }) => ({
        id,
        name: place.name,
        description: `${candidate.modernName} — ${candidateLabel(candidate)}`,
        coordinates: candidate.coordinates,
        kind: candidate.score >= 1000 ? ('confident' as const) : ('uncertain' as const),
      })),
      ...plotted.map((place) => ({
        id: place.id,
        name: place.name,
        description: place.qualifier,
        coordinates: place.location!.coordinates!,
        kind: 'study' as const,
        href: atlasHref(place.id, context),
        numbers: journey?.stops.flatMap((id, index) => (id === place.id ? [index + 1] : [])),
      })),
    ],
    [bibleLocations, plotted, context, journey]
  )
  const stops = useMemo(
    () =>
      journey?.stops
        .map((id) => plotted.find((place) => place.id === id)?.location?.coordinates)
        .filter((point): point is [number, number] => !!point) ?? [],
    [journey, plotted]
  )
  return (
    <section className="atlas-section">
      <h2>Places & journeys</h2>
      <div className="atlas-controls">
        <label className="field">
          Region
          <select
            aria-label="Region"
            value={region}
            onChange={(e) => {
              setFilters({ ...filters, region: e.target.value })
              setVisiblePlaces(30)
              setVisibleBible(30)
            }}
          >
            <option value="all">All mapped places</option>
            <option value="galilee">Galilee area</option>
            <option value="judea">Judea area</option>
          </select>
        </label>
        <div className="field">
          <div className="atlas-journey-label">
            <label htmlFor="atlas-journey">Journey</label>
            <a className="il" href="/atlas-3d/?view=journeys">
              Explore more journeys in 3D
            </a>
          </div>
          <select
            id="atlas-journey"
            value={journeyId}
            onChange={(e) => {
              setFilters({ ...filters, journeyId: e.target.value, region: 'all', eventId: '' })
              setVisiblePlaces(30)
            }}
          >
            <option value="">No journey selected</option>
            {journeys.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </div>
        <label className="field">
          Event
          <select
            aria-label="Event"
            value={eventId}
            onChange={(e) => {
              setFilters({ ...filters, eventId: e.target.value, region: 'all', journeyId: '' })
              setVisiblePlaces(30)
            }}
          >
            <option value="">No event selected</option>
            {events.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="atlas-map-layers" disabled={narrative}>
        <legend>Map layers</legend>
        <label>
          <input
            type="checkbox"
            checked={showBible}
            onChange={(e) => setFilters({ ...filters, showBible: e.target.checked })}
          />{' '}
          Bible places · OpenBible.info
        </label>
        <label>
          <input
            type="checkbox"
            checked={alternatives}
            onChange={(e) => {
              setFilters({ ...filters, alternatives: e.target.checked })
              setVisibleBible(30)
            }}
          />{' '}
          Alternative locations
        </label>
        <label>
          <input
            type="checkbox"
            checked={showStudy}
            onChange={(e) => setFilters({ ...filters, showStudy: e.target.checked })}
          />{' '}
          Study entry locations
        </label>
      </fieldset>
      {narrative && (
        <p className="atlas-muted">
          Showing study locations for the selected {journey ? 'journey' : 'event'}. Clear the
          selection to explore the OpenBible layer.
        </p>
      )}
      <figure className="atlas-map">
        <AtlasBasemap
          ref={focusStop}
          viewKey={JSON.stringify(filters)}
          markers={markers}
          stops={stops}
          selectedId={selected?.id ?? null}
          onSelect={setSelectedId}
        />
        <div className="atlas-map-legend" aria-label="Map legend">
          {journey ? (
            <span>Numbers follow the stops below. Select a number to zoom in.</span>
          ) : (
            <>
              <span>
                <i className="atlas-key atlas-key--confident" /> High confidence
              </span>
              <span>
                <i className="atlas-key atlas-key--uncertain" /> Uncertain identification
              </span>
              <span>
                <i className="atlas-key atlas-key--study" /> Study entry
              </span>
            </>
          )}
        </div>
        <figcaption id="atlas-map-caption">
          Biblical places over a modern map. Points are approximate; region and river markers
          represent areas, not boundaries. Dashed lines show narrative sequence, not travel routes.{' '}
          Place data:{' '}
          <a
            className="il"
            href="https://github.com/openbibleinfo/Bible-Geocoding-Data"
            target="_blank"
            rel="noreferrer"
          >
            OpenBible.info
          </a>{' '}
          (
          <a className="il" href="/licenses/openbible-geocoding.txt">
            CC BY 4.0
          </a>
          ), adapted. The highest-scored location is shown for each place; enable alternatives to
          compare candidates.
        </figcaption>
      </figure>
      {!markers.length && (
        <p className="atlas-empty" role="status">
          No mapped places match these filters. Enable a layer or reset the search, region, or
          passage filter.
        </p>
      )}
      {selected && (
        <section
          id="atlas-selected-place"
          className="atlas-map-selection"
          aria-label="Selected Bible place"
          aria-live="polite"
        >
          <div className="atlas-map-toolbar">
            <h3>{selected.place.name}</h3>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setSelectedId(null)}
            >
              Close place details
            </button>
          </div>
          <p>
            {selected.candidate.modernName} · {selected.place.types.join(', ')}
          </p>
          <p>
            {candidateLabel(selected.candidate)} · {selected.candidate.precision} locator.{' '}
            {formatNumber(selected.place.candidates.length)} candidate{' '}
            {selected.place.candidates.length === 1 ? 'location' : 'locations'} in the source.
          </p>
          <a className="il" href={selected.place.url} target="_blank" rel="noreferrer">
            View location evidence on OpenBible.info
          </a>
          <PassageLinks references={selected.place.references} />
        </section>
      )}
      {journey && (
        <div className="atlas-section">
          <h3>{journey.title}</h3>
          <p>{journey.note}</p>
          <ol className="atlas-stops">
            {journey.stops.map((id, i) => (
              <li key={`${id}-${i}`}>
                <EntityLink id={id} entities={entities} context={context} />
                {plotted.some((place) => place.id === id) && (
                  <button
                    type="button"
                    className="btn btn--secondary"
                    aria-label={`Show stop ${i + 1} on map`}
                    onClick={() => focusStop.current?.(id)}
                  >
                    Show on map
                  </button>
                )}
              </li>
            ))}
          </ol>
          <PassageLinks references={journey.references} />
        </div>
      )}
      {event && (
        <div className="atlas-section">
          <h3>{event.title}</h3>
          <p>{event.description}</p>
          <p>
            {event.entities.some((id) => plotted.some((place) => place.id === id))
              ? 'Larger markers identify mapped places connected to this event.'
              : 'This event has no reviewed coordinates. No location has been guessed.'}
          </p>
          <PassageLinks references={event.references} />
        </div>
      )}
      <h3>Map text alternative</h3>
      {showBible && !narrative && (
        <>
          <p className="atlas-muted" role="status">
            {formatNumber(bibleLocations.length)} OpenBible locations. Select a place to focus the
            map and read its passage links.
          </p>
          <ul className="atlas-bible-places">
            {bibleLocations.slice(0, visibleBible).map(({ place, candidate, id }) => (
              <li key={id}>
                <button
                  type="button"
                  className="atlas-place-button"
                  aria-pressed={selectedId === id}
                  onClick={() => {
                    setSelectedId(id)
                    document.querySelector('.atlas-map')?.scrollIntoView({ block: 'start' })
                  }}
                >
                  <strong>{place.name}</strong>
                  <span>
                    {candidate.modernName} · {candidateLabel(candidate)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {bibleLocations.length > visibleBible && (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setVisibleBible((count) => count + 30)}
            >
              Show more Bible places
            </button>
          )}
          {region === 'all' && openBiblePlaces.some((place) => !place.candidates.length) && (
            <details className="atlas-provenance">
              <summary>OpenBible places without coordinates</summary>
              <ul className="atlas-source-list">
                {openBiblePlaces
                  .filter((place) => !place.candidates.length)
                  .map((place) => (
                    <li key={place.id}>
                      <a className="il" href={place.url} target="_blank" rel="noreferrer">
                        {place.name}
                      </a>{' '}
                      — no resolved coordinates
                    </li>
                  ))}
              </ul>
            </details>
          )}
        </>
      )}
      {(showStudy || narrative) && (
        <>
          <p className="atlas-muted" role="status">
            {formatNumber(plotted.length)} mapped places. Select a marker or a place below to open
            its study entry.
          </p>
          <ol className="atlas-place-list">
            {plotted.slice(0, visiblePlaces).map((place) => (
              <li key={place.id}>
                <Link className="il" href={atlasHref(place.id, context)}>
                  {place.name} — {place.qualifier}
                </Link>
                <p>
                  Modern name: {place.location!.modernName}. Approximate:{' '}
                  {place.location!.coordinates![0]}°N, {place.location!.coordinates![1]}°E.
                </p>
                <p>
                  {place.location!.note}{' '}
                  <a className="il" href={place.location!.source} target="_blank" rel="noreferrer">
                    Coordinate source
                  </a>
                </p>
                <PassageLinks references={place.references} />
              </li>
            ))}
          </ol>
          {plotted.length > visiblePlaces && (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setVisiblePlaces((count) => count + 30)}
            >
              Show more places
            </button>
          )}
          <h3>Places without a plotted point</h3>
          <ul className="atlas-source-list">
            {unlocated.slice(0, visibleUnlocated).map((place) => (
              <li key={place.id}>
                <Link className="il" href={atlasHref(place.id, context)}>
                  {place.name} — {place.qualifier}
                </Link>
                <p>
                  {place.location?.confidence}: {place.location?.note}
                </p>
              </li>
            ))}
          </ul>
          {unlocated.length > visibleUnlocated && (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setVisibleUnlocated((count) => count + 20)}
            >
              Show more unlocated places
            </button>
          )}
        </>
      )}
    </section>
  )
}
