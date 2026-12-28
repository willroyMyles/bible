import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from 'react'
import { Minus, Plus, Maximize2 } from 'lucide-react'

type Point = { x: number; y: number }
type Camera = Point & { scale: number }
const MIN_ZOOM = 0.001
const MAX_ZOOM = 4

/** Zoom around an anchor so the person under a cursor or pinch stays in place. */
function zoomAt(camera: Camera, factor: number, anchor: Point, destination = anchor): Camera {
  const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.scale * factor))
  return {
    scale,
    x: destination.x - ((anchor.x - camera.x) / camera.scale) * scale,
    y: destination.y - ((anchor.y - camera.y) / camera.scale) * scale,
  }
}

export default function FamilyTreeCanvas({
  width,
  height,
  transitioning,
  radial,
  heading,
  trail,
  children,
}: {
  width: number
  height: number
  transitioning: boolean
  radial: boolean
  heading: ReactNode
  trail: ReactNode
  children: ReactNode
}) {
  const viewport = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const gestureStart = useRef<Point | null>(null)
  const dragged = useRef(false)
  const [grabbing, setGrabbing] = useState(false)
  const [size, setSize] = useState({ width: 800, height: 500 })
  const [override, setOverride] = useState<Camera | null>(null)
  const fitted = useMemo(() => {
    const scale = Math.min(1, (size.width - 32) / width, (size.height - 32) / height)
    return { scale, x: (size.width - width * scale) / 2, y: (size.height - height * scale) / 2 }
  }, [width, height, size])
  // A generation change refits the existing camera without remounting the SVG.
  const [lastSize, setLastSize] = useState({ width, height })
  if (lastSize.width !== width || lastSize.height !== height) {
    setLastSize({ width, height })
    setOverride(null)
  }
  const camera = override || fitted
  const center = { x: size.width / 2, y: size.height / 2 }

  useLayoutEffect(() => {
    const element = viewport.current
    if (!element) return
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    function wheel(event: WheelEvent) {
      event.preventDefault()
      const bounds = element!.getBoundingClientRect()
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size.height : 1
      if (event.shiftKey && !event.ctrlKey) {
        // Shift-wheel also offers horizontal panning for a mouse wheel.
        setOverride((current) => ({
          ...(current || fitted),
          x: (current || fitted).x - (event.deltaY + event.deltaX) * unit,
        }))
      } else {
        const factor = Math.exp(-Math.max(-150, Math.min(150, event.deltaY * unit)) * 0.008)
        setOverride((current) =>
          zoomAt(current || fitted, factor, {
            x: event.clientX - bounds.left,
            y: event.clientY - bounds.top,
          })
        )
      }
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [fitted, size.height])

  function point(event: PointerEvent<HTMLDivElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
  }
  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    if (!pointers.current.size) {
      dragged.current = false
      gestureStart.current = point(event)
    }
    pointers.current.set(event.pointerId, point(event))
    setGrabbing(true)
    if (pointers.current.size > 1) {
      dragged.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId)
    if (!previous) return
    const next = point(event)
    const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)?.[1]
    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y)
      const after = Math.hypot(next.x - other.x, next.y - other.y)
      if (before > 0) {
        setOverride((current) =>
          zoomAt(
            current || fitted,
            after / before,
            { x: (previous.x + other.x) / 2, y: (previous.y + other.y) / 2 },
            { x: (next.x + other.x) / 2, y: (next.y + other.y) / 2 }
          )
        )
      }
    } else {
      if (
        !dragged.current &&
        gestureStart.current &&
        Math.hypot(next.x - gestureStart.current.x, next.y - gestureStart.current.y) < 4
      )
        return
      dragged.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setOverride((current) => ({
        ...(current || fitted),
        x: (current || fitted).x + next.x - previous.x,
        y: (current || fitted).y + next.y - previous.y,
      }))
    }
    pointers.current.set(event.pointerId, next)
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
    if (!pointers.current.size) setGrabbing(false)
  }
  function zoom(factor: number) {
    setOverride((current) => zoomAt(current || fitted, factor, center))
  }

  return (
    <>
      <div className="family-diagram__header">
        {heading}
        <div className="family-zoom" aria-label="Diagram zoom">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={camera.scale <= MIN_ZOOM}
            onClick={() => zoom(1 / 1.3)}
          >
            <Minus size={16} />
          </button>
          <output aria-label="Zoom level">
            {(camera.scale * 100).toFixed(camera.scale < 0.1 ? 1 : 0)}%
          </output>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={camera.scale >= MAX_ZOOM}
            onClick={() => zoom(1.3)}
          >
            <Plus size={16} />
          </button>
          <button type="button" aria-label="Fit diagram" onClick={() => setOverride(null)}>
            <Maximize2 size={16} />
          </button>
        </div>
      </div>
      {trail}
      <div
        ref={viewport}
        className={`family-viewport${grabbing ? ' family-viewport--grabbing' : ''}`}
        tabIndex={0}
        role="region"
        aria-label="Interactive family diagram"
        aria-describedby="family-instructions"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={(event) => {
          if (event.target !== event.currentTarget) return
          pointers.current.delete(event.pointerId)
          if (!pointers.current.size) setGrabbing(false)
        }}
        onClickCapture={(event) => {
          if (dragged.current) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}
        onKeyDown={(event) => {
          const directions: Record<string, Point> = {
            ArrowLeft: { x: 60, y: 0 },
            ArrowRight: { x: -60, y: 0 },
            ArrowUp: { x: 0, y: 60 },
            ArrowDown: { x: 0, y: -60 },
          }
          const delta = directions[event.key]
          if (delta) {
            event.preventDefault()
            setOverride((current) => ({
              ...(current || fitted),
              x: (current || fitted).x + delta.x,
              y: (current || fitted).y + delta.y,
            }))
          } else if (['+', '=', '-', '0', 'Home'].includes(event.key)) {
            event.preventDefault()
            if (event.key === '0' || event.key === 'Home') setOverride(null)
            else zoom(event.key === '-' ? 1 / 1.3 : 1.3)
          }
        }}
        onFocusCapture={(event) => {
          const node = event.target.closest<SVGGElement>('.family-node')
          if (!node || !node.matches(':focus-visible')) return
          const x = Number(node.dataset.x) * camera.scale + camera.x
          const y = Number(node.dataset.y) * camera.scale + camera.y
          if (x < 80 || x > size.width - 80 || y < 28 || y > size.height - 28) {
            setOverride({ ...camera, x: camera.x + center.x - x, y: camera.y + center.y - y })
          }
        }}
      >
        <svg
          className="family-canvas"
          width="100%"
          height="100%"
          role="group"
          aria-label={radial ? 'Radial descendants graph' : 'Branching descendants tree'}
        >
          <g
            className="family-camera"
            data-transitioning={transitioning || undefined}
            data-fitted={!override || undefined}
            transform={`translate(${camera.x}, ${camera.y}) scale(${camera.scale})`}
          >
            {children}
          </g>
        </svg>
      </div>
    </>
  )
}
