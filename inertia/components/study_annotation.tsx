import { Link } from '@adonisjs/inertia/react'
import { QueueButton } from './reading_list'
import { TagPicker, resolveTags, type TagSelection } from './study_tags'
import { useEffect, useRef, useState } from 'react'
import {
  highlightColors,
  passageLabel,
  passageUrl,
  type Annotation,
  type StudyData,
  type Translation,
} from '../../shared/reader_study.js'
import { newStudyId, updateStudy, withReadVerses } from '~/hooks/use_study'

export function HighlightPicker({
  color,
  onChange,
}: {
  color: Annotation['color']
  onChange: (color: Annotation['color']) => void
}) {
  return (
    <fieldset className="study-highlight-picker">
      <legend>Highlight color</legend>
      <div
        className="study-swatches"
        role="toolbar"
        aria-label="Choose highlight color"
        onKeyDown={(event) => {
          const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
          const current = buttons.findIndex((button) => button === event.target)
          if (current < 0) return
          let destination: number
          if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') destination = current - 1
          else if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
            destination = current + 1
          else if (event.key === 'Home') destination = 0
          else if (event.key === 'End') destination = buttons.length - 1
          else return
          event.preventDefault()
          const next = buttons[(destination + buttons.length) % buttons.length]
          next.focus()
          next.click()
        }}
      >
        {Object.entries(highlightColors).map(([name, hex]) => (
          <button
            key={name}
            type="button"
            style={{ background: hex }}
            aria-label={`${name} highlight`}
            aria-pressed={color === name}
            tabIndex={color === name ? 0 : -1}
            onClick={() => onChange(name as Annotation['color'])}
          >
            {color === name ? '✓' : ''}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={!color}
          tabIndex={!color ? 0 : -1}
          onClick={() => onChange('')}
        >
          None
        </button>
      </div>
    </fieldset>
  )
}

type Props = {
  data: StudyData
  book: string
  chapter: number
  translation: Translation
  numbers: number[]
  verses: string[]
  selected: number
  selectedEnd: number
  queueVerse?: number
  selectedQuote?: string
  focusOnOpen?: boolean
  onRangeChange?: (start: number, end: number) => void
  annotation?: Annotation
  draft?: { text: string; onChange: (text: string) => void }
  onClose: () => void
}
export default function StudyAnnotation({
  data,
  book,
  chapter,
  translation,
  numbers,
  verses,
  selected: start,
  selectedEnd: end,
  queueVerse,
  selectedQuote,
  focusOnOpen = true,
  onRangeChange,
  annotation,
  draft,
  onClose,
}: Props) {
  const [color, setColor] = useState<Annotation['color']>(annotation?.color ?? 'yellow')
  const [underline, setUnderline] = useState(annotation?.underline ?? false)
  const [localNote, setLocalNote] = useState(annotation?.note ?? '')
  const note = draft?.text ?? localNote
  const setNote = draft?.onChange ?? setLocalNote
  const [selection, setSelection] = useState<TagSelection>({
    tags: annotation?.tags ?? [],
    newTags: [],
  })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const noteField = useRef<HTMLTextAreaElement>(null)
  const shouldFocusOnOpen = useRef(focusOnOpen)
  useEffect(() => {
    if (!shouldFocusOnOpen.current) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    noteField.current?.focus({ preventScroll: true })
    noteField.current?.scrollIntoView({ block: 'nearest' })
    return () => opener?.focus({ preventScroll: true })
  }, [])
  const href = passageUrl(book, chapter, translation, start, end)
  const quote =
    selectedQuote ??
    numbers.flatMap((n, i) => (n >= start && n <= end ? [verses[i]] : [])).join(' ')
  async function save() {
    setBusy(true)
    const record: Annotation = {
      id: annotation?.id ?? newStudyId(),
      book,
      chapter,
      translation,
      start,
      end,
      set: annotation?.set ?? data.activeSet,
      color,
      underline,
      note,
      tags: selection.tags,
      quote,
      updatedAt: new Date().toISOString(),
    }
    const ok = await updateStudy((current) => {
      const { allTags, tags } = resolveTags(current.tags, selection)
      return {
        ...withReadVerses(
          current,
          record,
          numbers.filter((n) => n >= start && n <= end)
        ),
        tags: allTags,
        annotations: [
          ...current.annotations.filter((a) => a.id !== record.id),
          { ...record, tags },
        ],
      }
    })
    setBusy(false)
    if (ok) onClose()
  }
  return (
    <section
      className="study-annotation"
      aria-label="Verse annotation"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        }
      }}
    >
      <div className="study-panel-heading">
        <h3>{annotation ? 'Edit annotation' : 'Annotate passage'}</h3>
        <button type="button" onClick={onClose} aria-label="Close annotation">
          Close
        </button>
      </div>
      <p>
        <Link href={href} className="il">
          {passageLabel(book, chapter, start, end)}
        </Link>{' '}
        · {translation.toUpperCase()} · {annotation?.set ?? data.activeSet}
      </p>
      {onRangeChange && (
        <p>Select text in the Bible or adjust the verse range to change this passage.</p>
      )}
      <blockquote className="study-annotation-quote" aria-label="Selected passage">
        <Link className="notebook-passage" href={href}>
          {quote}
        </Link>
      </blockquote>
      {onRangeChange && (
        <div className="study-actions">
          <label>
            From verse
            <select
              aria-label="From verse"
              value={start}
              onChange={(e) => {
                const n = Number(e.target.value)
                onRangeChange(n, Math.max(n, end))
              }}
            >
              {numbers.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Through verse
            <select
              aria-label="Through verse"
              value={end}
              onChange={(e) => onRangeChange(start, Number(e.target.value))}
            >
              {numbers
                .filter((n) => n >= start)
                .map((n) => (
                  <option key={n}>{n}</option>
                ))}
            </select>
          </label>
        </div>
      )}
      {onRangeChange && (
        <div className="study-queue-action">
          <QueueButton
            target={{
              book,
              chapter,
              translation,
              verse: queueVerse ?? start,
              endVerse: !queueVerse && end > start ? end : undefined,
            }}
          />
          {queueVerse && start !== end && <span>{passageLabel(book, chapter, queueVerse)}</span>}
        </div>
      )}
      <HighlightPicker color={color} onChange={setColor} />
      <label className="study-check">
        <input
          type="checkbox"
          checked={underline}
          onChange={(e) => setUnderline(e.target.checked)}
        />
        Underline instead of highlight
      </label>
      <label>
        Verse note
        <textarea
          ref={noteField}
          aria-label="Verse note"
          value={note}
          maxLength={100000}
          rows={5}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What stands out in this passage?"
        />
      </label>
      <TagPicker available={data.tags} value={selection} onChange={setSelection} disabled={busy} />
      <div className="study-actions">
        <button className="study-primary" type="button" disabled={busy} onClick={() => void save()}>
          Save annotation
        </button>
        <button
          type="button"
          onClick={() =>
            void navigator.clipboard
              .writeText(
                `${quote}\n— ${passageLabel(book, chapter, start, end)} (${translation.toUpperCase()})`
              )
              .then(
                () => setMessage('Passage copied.'),
                () => setMessage('Copy unavailable. Select and copy the passage text.')
              )
          }
        >
          Copy passage
        </button>
      </div>
      <p role="status">{message}</p>
    </section>
  )
}
