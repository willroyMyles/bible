import { useState } from 'react'
import type {
  AtlasContext,
  AtlasEntity,
  AtlasJourney,
  AtlasEvent,
  AtlasSummary,
} from '../../shared/study_atlas'
import { atlasHref, EntityLink, PassageLinks } from '~/components/atlas_shared'
import { Link } from '@adonisjs/inertia/react'

// Local equirectangular locator. All geometry is derived from cited coordinates;
// no invented coastline, political boundary, road, or archaeological site polygon.
export default function AtlasMap({
  places,
  journeys,
  events,
  entities,
  context,
}: {
  places: AtlasEntity[]
  journeys: AtlasJourney[]
  events: AtlasEvent[]
  entities: AtlasSummary[]
  context: AtlasContext
}) {
  const [journeyId, setJourneyId] = useState('')
  const [eventId, setEventId] = useState('')
  const [region, setRegion] = useState('all')
  const journey = journeys.find((item) => item.id === journeyId)
  const event = events.find((item) => item.id === eventId)
  const plotted = places.filter(
    (place) =>
      place.location?.coordinates &&
      (region !== 'galilee' || place.id === 'nazareth') &&
      (region !== 'judea' || ['jerusalem', 'bethlehem-judah'].includes(place.id))
  )
  const project = ([lat, lon]: [number, number]) => ({
    x: 80 + (lon - 34.9) * 650,
    y: 430 - (lat - 31.5) * 270,
  })
  const stops =
    journey?.stops
      .map((id) => places.find((place) => place.id === id)!)
      .filter((place) => plotted.some((item) => item.id === place.id)) ?? []
  return (
    <section className="atlas-section">
      <h2>Places & journeys</h2>
      <div className="atlas-controls">
        <label className="field">
          Region
          <select aria-label="Region" value={region} onChange={(e) => setRegion(e.target.value)}>
            <option value="all">All mapped places</option>
            <option value="galilee">Galilee · Nazareth</option>
            <option value="judea">Judea · Bethlehem & Jerusalem</option>
          </select>
        </label>
        <label className="field">
          Journey
          <select
            aria-label="Journey"
            value={journeyId}
            onChange={(e) => {
              setJourneyId(e.target.value)
              setRegion('all')
              setEventId('')
            }}
          >
            <option value="">No journey selected</option>
            {journeys.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Event
          <select
            aria-label="Event"
            value={eventId}
            onChange={(e) => {
              setEventId(e.target.value)
              setJourneyId('')
              setRegion('all')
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
      <figure className="atlas-map">
        <svg
          viewBox="0 0 620 480"
          role="img"
          aria-labelledby="atlas-map-title atlas-map-description"
        >
          <title id="atlas-map-title">Geographic locator of reviewed biblical places</title>
          <desc id="atlas-map-description">
            North is up. Latitude and longitude grid with numbered places, detailed in the text list
            below. Dashed journey lines indicate narrative sequence, not a travel route.
          </desc>
          <rect x="1" y="1" width="618" height="478" rx="8" className="atlas-map__background" />
          {[31.5, 32, 32.5, 33].map((lat) => {
            const { y } = project([lat, 35])
            return (
              <g key={lat}>
                <line x1="55" y1={y} x2="580" y2={y} className="atlas-map__grid" />
                <text x="12" y={y + 5}>
                  {lat}°N
                </text>
              </g>
            )
          })}
          {[35, 35.3, 35.6].map((lon) => {
            const { x } = project([32, lon])
            return (
              <g key={lon}>
                <line x1={x} y1="25" x2={x} y2="440" className="atlas-map__grid" />
                <text x={x - 20} y="465">
                  {lon}°E
                </text>
              </g>
            )
          })}
          <text x="560" y="25">
            N ↑
          </text>
          {stops.length > 1 && (
            <polyline
              points={stops
                .map((place) => {
                  const p = project(place.location!.coordinates!)
                  return `${p.x},${p.y}`
                })
                .join(' ')}
              className="atlas-map__journey"
            />
          )}
          {plotted.map((place, index) => {
            const p = project(place.location!.coordinates!)
            const active = event?.entities.includes(place.id)
            return (
              <g key={place.id}>
                <circle cx={p.x} cy={p.y} r={active ? 13 : 8} className="atlas-map__point" />
                <text
                  x={p.x + 17}
                  y={p.y + (place.id === 'bethlehem-judah' ? 17 : -10)}
                  className="atlas-map__label"
                >
                  {index + 1}. {place.name}
                </text>
              </g>
            )
          })}
        </svg>
        <figcaption>
          Approximate town locations on a latitude/longitude locator map. No borders, exact ancient
          sites, or roads are drawn. Region filters group the listed towns; they do not define
          boundaries.
        </figcaption>
      </figure>
      {journey && (
        <div className="atlas-section">
          <h3>{journey.title}</h3>
          <p>{journey.note}</p>
          <ol className="atlas-stops">
            {journey.stops.map((id, i) => (
              <li key={`${id}-${i}`}>
                <EntityLink id={id} entities={entities} context={context} />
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
      <ol className="atlas-place-list">
        {plotted.map((place) => (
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
                Coordinate source (Getty TGN)
              </a>
            </p>
            <PassageLinks references={place.references} />
          </li>
        ))}
      </ol>
      <h3>Places without a plotted point</h3>
      <ul className="atlas-source-list">
        {places
          .filter((place) => !place.location?.coordinates)
          .map((place) => (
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
    </section>
  )
}
