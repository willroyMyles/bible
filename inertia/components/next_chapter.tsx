import { useEffect, useId, useRef, useState } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { router } from '@inertiajs/react'
import { ArrowRight, Check, ChevronDown } from 'lucide-react'
import { markStudied } from '~/hooks/use_study'
import type { ReaderChapter } from './study_reader'

export default function NextChapter({
  chapter,
  label,
  href,
  disabled,
}: {
  chapter: ReaderChapter
  label: string
  href: string
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const group = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (!group.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  return (
    <div
      className="next-chapter"
      ref={group}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Next chapter: ${label}`}
        onClick={() => setOpen(!open)}
      >
        <span>
          <small>Next chapter</small>
          {label}
        </span>
        <ChevronDown size={16} aria-hidden />
      </button>
      <div id={id} hidden={!open} role="group" aria-label="Next chapter actions">
        <button
          type="button"
          disabled={disabled}
          onClick={async () => {
            if (await markStudied(chapter, chapter.verseNumbers)) router.visit(href)
          }}
        >
          <Check size={16} aria-hidden /> Mark as read and next chapter
        </button>
        <Link href={href}>
          <ArrowRight size={16} aria-hidden /> Next chapter
        </Link>
      </div>
    </div>
  )
}
