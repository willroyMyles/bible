import { useEffect, useRef, useState } from 'react'
import type * as Leaflet from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type AtlasMarker = {
  id: string
  name: string
  description: string
  coordinates: [number, number]
  kind: 'confident' | 'uncertain' | 'study'
  href?: string
}

export default function AtlasBasemap({
  markers,
  stops,
  selectedId,
  onSelect,
}: {
  markers: AtlasMarker[]
  stops: [number, number][]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const fit = useRef<() => void>(() => {})
  const [runtime, setRuntime] = useState<{ map: Leaflet.Map; L: typeof Leaflet } | null>(null)
  const [error, setError] = useState('')
  const [tileError, setTileError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let disposed = false
    let map: Leaflet.Map | undefined
    let observer: ResizeObserver | undefined
    import('leaflet')
      .then((L) => {
        if (disposed || !container.current) return
        map = L.map(container.current, {
          scrollWheelZoom: false,
          minZoom: 2,
          maxZoom: 18,
          zoomAnimation: false,
          fadeAnimation: false,
        }).setView([32, 35], 6)
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        })
          .on('tileerror', () => setTileError(true))
          .addTo(map)
        L.control.scale({ imperial: false }).addTo(map)
        observer = new ResizeObserver(() => map?.invalidateSize())
        observer.observe(container.current)
        setRuntime({ map, L })
      })
      .catch(() => {
        if (!disposed)
          setError('The interactive map could not load. You can still browse the places below.')
      })
    return () => {
      disposed = true
      observer?.disconnect()
      map?.remove()
    }
  }, [attempt])

  useEffect(() => {
    if (!runtime) return
    const { map, L } = runtime
    const layer = L.layerGroup().addTo(map)
    if (stops.length > 1)
      L.polyline(stops, {
        color: '#343b48',
        weight: 3,
        dashArray: '7 7',
        interactive: false,
      }).addTo(layer)
    for (const marker of markers) {
      const color =
        marker.kind === 'confident'
          ? '#346d61'
          : marker.kind === 'uncertain'
            ? '#a96521'
            : '#343b48'
      const point = L.circleMarker(marker.coordinates, {
        radius: markers.length > 100 ? 4 : 8,
        color: marker.kind === 'uncertain' ? color : '#fffdf6',
        fillColor: marker.kind === 'uncertain' ? '#fffdf6' : color,
        fillOpacity: marker.kind === 'uncertain' ? 0.75 : 1,
        weight: markers.length > 100 ? 1.5 : 2.5,
        className: marker.kind === 'study' ? 'atlas-map__point' : 'atlas-map__bible-point',
      }).addTo(layer)
      const label = document.createElement('span')
      label.textContent = `${marker.name} · ${marker.description}`
      point.bindTooltip(label)
      if (marker.href) {
        const link = document.createElement('a')
        link.href = marker.href
        link.textContent = `Open study entry: ${marker.name}`
        point.bindPopup(link)
      } else {
        const popup = document.createElement('div')
        const title = document.createElement('strong')
        title.textContent = marker.name
        const description = document.createElement('p')
        description.textContent = marker.description
        const details = document.createElement('a')
        details.href = '#atlas-selected-place'
        details.textContent = 'Read passages & location evidence'
        popup.append(title, description, details)
        point.bindPopup(popup).on('click', () => onSelect(marker.id))
      }
      // The searchable text list provides the same actions without traversing thousands of markers.
      point.getElement()?.setAttribute('aria-label', label.textContent)
    }
    fit.current = () => {
      if (markers.length)
        map.fitBounds(L.latLngBounds(markers.map((marker) => marker.coordinates)), {
          padding: [30, 30],
          maxZoom: 11,
          animate: false,
        })
      else map.setView([32, 35], 6, { animate: false })
    }
    fit.current()
    return () => {
      layer.remove()
    }
  }, [runtime, markers, stops, onSelect])

  useEffect(() => {
    const marker = markers.find((item) => item.id === selectedId)
    if (runtime && marker)
      runtime.map.setView(marker.coordinates, Math.max(runtime.map.getZoom(), 10), {
        animate: false,
      })
  }, [runtime, selectedId, markers])

  return (
    <>
      <div className="atlas-map-toolbar">
        <span>Drag to explore · Use + / − to zoom</span>
        <button
          type="button"
          className="btn btn--secondary"
          disabled={!runtime}
          onClick={() => fit.current()}
        >
          Fit all places
        </button>
      </div>
      <div
        ref={container}
        className="atlas-basemap"
        role="region"
        aria-label="Interactive map of biblical places"
        aria-describedby="atlas-map-caption"
      />
      {!runtime && !error && <p role="status">Loading map…</p>}
      {error && (
        <p role="alert">
          {error}{' '}
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              setError('')
              setAttempt((value) => value + 1)
            }}
          >
            Retry map
          </button>
        </p>
      )}
      {tileError && (
        <p className="atlas-muted" role="status">
          Some background map tiles could not load. Bible markers and the text list are still
          available.
        </p>
      )}
    </>
  )
}
