import { useDownloadedBundles } from './offline_download'
import { useOffline } from '~/hooks/use_offline'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { router } from '@inertiajs/react'
import type * as Leaflet from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type AtlasMarker = {
  id: string
  name: string
  description: string
  coordinates: [number, number]
  kind: 'confident' | 'uncertain' | 'study'
  href?: string
  numbers?: number[]
}

type Viewport = { viewKey: string; center: [number, number]; zoom: number }

function studyLink(href: string, name: string) {
  const link = document.createElement('a')
  link.href = href
  link.textContent = `Open study entry: ${name}`
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return
    event.preventDefault()
    router.visit(href)
  })
  return link
}

// The bundled masks are plate carrée, so use geographic coordinates instead of Web Mercator.
async function savedMap(map: Leaflet.Map, L: typeof Leaflet, signal: AbortSignal) {
  const attribution = '<a href="/licenses/atlas-3d.txt">The Anselm Project · Natural Earth</a>'
  L.imageOverlay(
    '/atlas-3d/data/wide_mask.png',
    [
      [12, -8],
      [46, 56],
    ],
    { pane: 'tilePane', className: 'atlas-coast', attribution }
  ).addTo(map)
  L.imageOverlay(
    '/atlas-3d/data/holy_mask.png',
    [
      [27.5, 32],
      [34.5, 37.5],
    ],
    { pane: 'tilePane', className: 'atlas-coast' }
  ).addTo(map)
  const [rivers, modern] = await Promise.all(
    ['rivers', 'modern'].map(async (file) => {
      const response = await fetch('/atlas-3d/data/' + file + '.json', { signal })
      return response.json()
    })
  )
  if (signal.aborted) return
  const renderer = L.canvas({ pane: 'tilePane' })
  for (const river of rivers) {
    L.polyline(
      river.pts.map(([lng, lat]: number[]) => [lat, lng]),
      { renderer, color: '#76aaca', weight: river.big ? 2 : 1, interactive: false }
    ).addTo(map)
  }
  for (const [disputed, coords] of modern.lines) {
    const line: Leaflet.LatLngTuple[] = []
    for (let i = 0; i < coords.length; i += 2) line.push([coords[i + 1], coords[i]])
    L.polyline(line, {
      renderer,
      color: '#958979',
      weight: 1,
      dashArray: disputed ? '4 4' : undefined,
      interactive: false,
    }).addTo(map)
  }
}
export default function AtlasBasemap({
  ref,
  viewKey,
  markers,
  stops,
  selectedId,
  onSelect,
}: {
  ref: Ref<(id: string) => void>
  viewKey: string
  markers: AtlasMarker[]
  stops: [number, number][]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const offline = useOffline()
  const downloaded = useDownloadedBundles()?.includes('atlas')
  const [onlineMap, setOnlineMap] = useState(false)
  const regional = offline || (downloaded && !onlineMap)
  const container = useRef<HTMLDivElement>(null)
  const fit = useRef<() => void>(() => {})
  const pins = useRef(new Map<string, Leaflet.Marker>())
  const [runtime, setRuntime] = useState<{ map: Leaflet.Map; L: typeof Leaflet } | null>(null)
  const [error, setError] = useState('')
  const [tileError, setTileError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useImperativeHandle(
    ref,
    () => (id) => {
      const pin = pins.current.get(id)
      if (!pin) return
      container.current?.scrollIntoView({ block: 'center' })
      pin.getElement()?.focus({ preventScroll: true })
      pin.fire('click')
    },
    []
  )

  useEffect(() => {
    let disposed = false
    const controller = new AbortController()
    let map: Leaflet.Map | undefined
    let observer: ResizeObserver | undefined
    import('leaflet')
      .then((L) => {
        if (disposed || !container.current) return
        map = L.map(container.current, {
          crs: regional ? L.CRS.EPSG4326 : L.CRS.EPSG3857,
          scrollWheelZoom: false,
          minZoom: 2,
          maxZoom: 18,
          zoomAnimation: false,
          fadeAnimation: false,
        }).setView([32, 35], 6)
        if (regional) {
          void savedMap(map, L, controller.signal).catch(() => {
            if (!disposed) setTileError(true)
          })
        } else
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
      controller.abort()
      observer?.disconnect()
      map?.remove()
    }
  }, [attempt, regional])

  useEffect(() => {
    if (!runtime) return
    const { map, L } = runtime
    const layer = L.layerGroup().addTo(map)
    const journeyPins = pins.current
    for (const marker of markers) {
      if (marker.numbers?.length && marker.href) {
        // Put consecutive stop labels on opposite sides of their actual coordinates.
        const left = marker.numbers[0] % 2 === 0
        const label = `${marker.name} · ${marker.numbers.length > 1 ? 'Stops' : 'Stop'} ${marker.numbers.join(', ')}`
        const pin = L.marker(marker.coordinates, {
          title: label,
          icon: L.divIcon({
            className: `atlas-map__point atlas-map__stop atlas-map__stop--${left ? 'left' : 'right'}`,
            html: marker.numbers.join('·'),
            iconSize: [40, 36],
            iconAnchor: [left ? 42 : -2, 18],
            popupAnchor: [left ? -22 : 22, -17],
          }),
        }).addTo(layer)
        pin.getElement()?.setAttribute('aria-label', label)
        pin.on('click', () => {
          map.setView(pin.getLatLng(), Math.max(map.getZoom(), 11), { animate: false })
        })
        pin.bindPopup(studyLink(marker.href, marker.name))
        journeyPins.set(marker.id, pin)
        continue
      }
      const color =
        marker.kind === 'confident'
          ? '#346d61'
          : marker.kind === 'uncertain'
            ? '#a96521'
            : '#343b48'
      const point = L.circleMarker(marker.coordinates, {
        radius: markers.length > 100 ? 5 : 8,
        color,
        fillColor: color,
        fillOpacity: marker.kind === 'uncertain' ? 0.18 : 0.85,
        weight: 2,
        className: marker.kind === 'study' ? 'atlas-map__point' : 'atlas-map__bible-point',
      }).addTo(layer)
      const label = document.createElement('span')
      label.textContent = `${marker.name} · ${marker.description}`
      point.bindTooltip(label)
      if (marker.href) {
        point.bindPopup(studyLink(marker.href, marker.name))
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
    if (stops.length > 1)
      L.polyline(stops, { color: '#343b48', weight: 3, dashArray: '7 7' }).addTo(layer)
    fit.current = () => {
      map.closePopup()
      if (markers.length)
        map.fitBounds(L.latLngBounds(markers.map((marker) => marker.coordinates)), {
          padding: [journeyPins.size ? 52 : 30, 30],
          maxZoom: 11,
          animate: false,
        })
      else map.setView([32, 35], 6, { animate: false })
    }
    // Inertia can rehydrate props after a full-page visit to the 3D atlas.
    // Restore only the matching map, so a new filter still fits its own places.
    const saved = router.restore<Viewport>('atlas.viewport')
    const rememberView = () => {
      const { lat, lng } = map.getCenter()
      router.remember({ viewKey, center: [lat, lng], zoom: map.getZoom() }, 'atlas.viewport')
    }
    if (saved?.viewKey === viewKey) {
      map.setView(saved.center, saved.zoom, { animate: false })
    } else {
      fit.current()
      rememberView()
    }
    map.on('moveend', rememberView)
    return () => {
      map.off('moveend', rememberView)
      journeyPins.clear()
      layer.remove()
    }
  }, [runtime, markers, stops, onSelect, viewKey])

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
        <span>{regional ? 'Saved regional map · ' : ''}Drag to explore · Use + / − to zoom</span>
        {downloaded && !offline && (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setOnlineMap(!onlineMap)}
          >
            {onlineMap ? 'Use saved map' : 'Use online map'}
          </button>
        )}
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
