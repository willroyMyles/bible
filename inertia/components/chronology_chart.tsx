import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type SetStateAction,
} from 'react'
import { ChevronLeft, ChevronRight, MoveHorizontal } from 'lucide-react'
import {
  dateLabel,
  eras,
  dateRange,
  extent,
  windowAt,
  type Period,
  type TimelineEntry,
} from '../../shared/chronology.js'
import { barHeight, layout, rowHeight } from '~/lib/chronology_layout'

// Keep the chart buttons visible and interactive while the 3D renderer loads.
const TimelineScene = lazy(() => import('./timeline_scene').catch(() => ({ default: () => <></> })))

export default function ChronologyChart({
  range,
  entries,
  focused,
  onChange,
  onSelect,
}: {
  range: Period
  focused: TimelineEntry | null
  entries: TimelineEntry[]
  onChange: (range: SetStateAction<Period>) => void
  onSelect: (entry: TimelineEntry) => void
}) {
  const plot = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const drag = useRef<{ x: number; start: number; moved: boolean } | null>(null)
  const length = range.end - range.start
  const { ticks, markers, rows, bars, scale } = useMemo(
    () => layout(entries, range, width),
    [entries, range, width]
  )
  useEffect(() => {
    const element = scroller.current!
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const element = plot.current!
    let pixels = 0
    let frame = 0
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey || drag.current?.moved) return
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)
      if (!horizontal && !event.shiftKey) return
      const delta = horizontal ? event.deltaX : event.deltaY
      if (!delta) return
      // Claim only sideways gestures. Leave vertical scroll and pinch zoom native.
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientWidth : 1
      pixels += delta * unit
      if (frame) return
      frame = requestAnimationFrame(() => {
        const years = pixels / scale
        pixels = 0
        frame = 0
        onChange((current) => windowAt(current.start + years, current.end - current.start))
      })
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => {
      element.removeEventListener('wheel', wheel)
      cancelAnimationFrame(frame)
    }
  }, [onChange, scale])
  useEffect(() => {
    const pane = scroller.current!
    if (focused) {
      const button = pane.closest('.ct-plot')?.querySelector<HTMLElement>('[data-focused="true"]')
      button?.focus({ preventScroll: true })
      button?.scrollIntoView({ block: 'nearest' })
    } else if (eras.some((era) => era === range)) {
      pane.scrollTop = 0
    }
  }, [focused, range, width])
  function pan(direction: number) {
    onChange(windowAt(range.start + (direction * length) / 3, length))
  }
  return (
    <section
      className="ct-chart"
      aria-label="Interactive chronology"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault()
          pan(e.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <div
        ref={plot}
        className="ct-plot"
        tabIndex={0}
        role="group"
        aria-label={
          dateRange(range) +
          '. Scroll sideways, drag or use left and right arrows to move through time.'
        }
        onMouseDown={(e) => {
          // Suppress native text selection even when a drag crosses button boundaries.
          if (e.button !== 0) return
          e.preventDefault()
          const target = (e.target as Element).closest('button') ?? e.currentTarget
          target.focus({ preventScroll: true })
        }}
        onPointerDown={(e) => {
          if (e.button === 0 && e.isPrimary)
            drag.current = { x: e.clientX, start: range.start, moved: false }
        }}
        onPointerMove={(e) => {
          const anchor = drag.current
          if (!anchor || !e.isPrimary || !e.buttons) return
          const distance = anchor.x - e.clientX
          if (!anchor.moved && Math.abs(distance) < 6) return
          if (!anchor.moved) e.currentTarget.setPointerCapture(e.pointerId)
          anchor.moved = true
          onChange(windowAt(anchor.start + distance / scale, length))
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
      >
        <div className="ct-grid" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t.label} style={{ left: t.left }}>
              <b>{t.label}</b>
            </span>
          ))}
        </div>
        <div className="ct-markers">
          {markers.map((m) => (
            <button
              type="button"
              key={m.entry.name}
              data-focused={focused === m.entry}
              onClick={() => onSelect(m.entry)}
              style={{ left: m.labelLeft, width: m.labelWidth }}
              title={dateLabel(m.entry.start)}
            >
              {m.entry.name}
              <i style={{ left: m.left - m.labelLeft }} />
            </button>
          ))}
        </div>
        <div className="ct-viewport">
          {markers.map((m) => (
            <div className="ct-guide" key={m.entry.name} style={{ left: m.left }} />
          ))}
          <Suspense fallback={null}>
            <TimelineScene bars={bars} scroller={scroller} />
          </Suspense>
          <div className="ct-scroll" ref={scroller}>
            {rows.map(
              ({ entry, left, width: size, inside, after, color, space, showAge, showDates }) => (
                <div className="ct-lane" key={entry.name} style={{ height: rowHeight }}>
                  <button
                    type="button"
                    aria-label={entry.name}
                    title={entry.name + ' · ' + dateRange(entry)}
                    className="ct-bar"
                    data-focused={focused === entry}
                    data-event={entry.kind === 'Event'}
                    style={
                      { left, 'width': size, 'height': barHeight, '--bar': color } as CSSProperties
                    }
                    onClick={() => onSelect(entry)}
                  >
                    {entry.start < range.start && (
                      <ChevronLeft aria-hidden="true" className="ct-continues-left" size={14} />
                    )}
                    {entry.end > range.end && (
                      <ChevronRight aria-hidden="true" className="ct-continues-right" size={14} />
                    )}
                    <span
                      style={inside ? undefined : { maxWidth: space }}
                      className={inside ? 'ct-inside' : after ? 'ct-after' : 'ct-before'}
                    >
                      <strong>{entry.name}</strong>
                      {showDates && <span>{dateRange(entry)}</span>}
                      {showAge && <small>{entry.end - entry.start} yrs</small>}
                    </span>
                  </button>
                </div>
              )
            )}
            {rows.length === 0 && (
              <p className="ct-empty">
                {markers.length
                  ? 'Select a marker to explore this event.'
                  : 'No entries in this interval. Zoom out to see more.'}
              </p>
            )}
          </div>
        </div>
      </div>
      <footer>
        <span>
          <MoveHorizontal size={16} /> Scroll sideways or drag to pan
        </span>
        <button
          type="button"
          aria-label="Earlier years"
          disabled={range.start === extent.start}
          onClick={() => pan(-1)}
        >
          <ChevronLeft size={17} />
        </button>
        <output>{dateRange(range)}</output>
        <button
          type="button"
          aria-label="Later years"
          disabled={range.end === extent.end}
          onClick={() => pan(1)}
        >
          <ChevronRight size={17} />
        </button>
      </footer>
    </section>
  )
}
