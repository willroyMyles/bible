import { useEffect, useRef } from 'react'

export default function VerseNumber({
  number,
  reference,
  selected,
  onSelect,
  onToggle,
}: {
  number: number
  reference: string
  selected?: boolean
  onSelect: () => void
  onToggle: () => void
}) {
  const press = useRef<{ timer: number; x: number; y: number } | null>(null)
  const held = useRef(false)
  function cancel() {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
  }
  useEffect(() => cancel, [])
  return (
    <sup>
      <button
        type="button"
        className="verse-number"
        aria-label={`${selected === undefined ? 'Annotate' : 'Select'} ${reference}`}
        aria-pressed={selected}
        title="Tap to annotate · Hold or Shift-click to select verses"
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) return
          cancel()
          held.current = false
          event.currentTarget.setPointerCapture(event.pointerId)
          press.current = {
            x: event.clientX,
            y: event.clientY,
            timer: window.setTimeout(() => {
              held.current = true
              onToggle()
            }, 480),
          }
        }}
        onPointerMove={(event) => {
          const start = press.current
          if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
            held.current = true
            cancel()
          }
        }}
        onPointerCancel={cancel}
        onPointerUp={cancel}
        onLostPointerCapture={cancel}
        onClick={(event) => {
          if (held.current && event.detail) return
          if (selected !== undefined || event.shiftKey) onToggle()
          else onSelect()
        }}
      >
        {number}
      </button>
    </sup>
  )
}
