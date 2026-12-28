import { useRef, useState } from 'react'

const duration = 2000

export default function HoldDelete({ item, onDelete }: { item: string; onDelete: () => void }) {
  const press = useRef<{ id: number; start: number } | null>(null)
  const [holding, setHolding] = useState(false)
  function cancel() {
    press.current = null
    setHolding(false)
  }

  return (
    <button
      type="button"
      className="hold-delete"
      data-holding={holding}
      title="Hold for two seconds, then release to delete. Use Enter or Space for a confirmation prompt."
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        press.current = { id: event.pointerId, start: event.timeStamp }
        setHolding(true)
      }}
      onPointerMove={(event) => {
        if (press.current?.id !== event.pointerId) return
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < left ||
          event.clientX > right ||
          event.clientY < top ||
          event.clientY > bottom
        )
          cancel()
      }}
      onPointerUp={(event) => {
        if (press.current?.id !== event.pointerId) return
        const elapsed = event.timeStamp - press.current.start
        cancel()
        if (elapsed >= duration) onDelete()
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onBlur={cancel}
      onKeyDown={(event) => {
        if (event.key === 'Escape') cancel()
      }}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        // Keyboard and assistive technology activation need no timed gesture.
        if (event.detail === 0 && !press.current && window.confirm(`Delete this ${item}?`))
          onDelete()
      }}
    >
      Hold to delete {item}
      <span
        aria-hidden="true"
        style={{ transitionDuration: holding ? duration + 'ms' : undefined }}
      >
        Hold to delete {item}
      </span>
      <strong aria-hidden="true" style={{ transitionDelay: holding ? duration + 'ms' : undefined }}>
        Release to delete
      </strong>
    </button>
  )
}
