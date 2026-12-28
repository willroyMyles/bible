import { Copy, X } from 'lucide-react'
import { toast } from 'sonner'
import { newStudyId, updateStudy, useStudy, withReadVerses } from '~/hooks/use_study'
import {
  highlightColors,
  passageLabel,
  type Annotation,
  type Highlight,
} from '../../shared/reader_study.js'
import type { SelectionPopup } from './reader_verses'

export default function SelectedVerses({
  picked,
  fillRange,
  close,
}: {
  picked: SelectionPopup
  fillRange?: () => void
  close: () => void
}) {
  const { data, ready, saving } = useStudy()
  const { book, chapter, translation, numbers } = picked.passage
  const verses = picked.selection.chapter.verseDetails.filter((v) => numbers.includes(v.number))
  async function copy() {
    const lines = verses.map((v) => `${v.number} ${v.text}`)
    try {
      await navigator.clipboard.writeText(
        `${passageLabel(book, chapter)} (${translation.toUpperCase()})\n${lines.join('\n')}`
      )
      toast.success('Verses copied')
      close()
    } catch {
      toast.error('Copy unavailable. Select and copy the passage text.')
    }
  }

  // An annotation stores a single range. Keep gaps unmarked and each run editable.
  async function highlight(color: Highlight) {
    const updatedAt = new Date().toISOString()
    const notes: Annotation[] = []
    for (const { number, text } of verses) {
      const previous = notes.at(-1)
      if (previous && previous.end + 1 === number) {
        previous.end = number
        previous.quote += ' ' + text
      } else {
        notes.push({
          id: newStudyId(),
          book,
          chapter,
          translation,
          start: number,
          end: number,
          set: data.activeSet,
          color,
          underline: false,
          note: '',
          tags: [],
          quote: text,
          updatedAt,
        })
      }
    }
    const saved = await updateStudy((current) => ({
      ...withReadVerses(current, picked.passage, numbers),
      annotations: [...current.annotations, ...notes],
    }))
    if (saved) close()
  }
  return (
    <>
      <div className="verse-selection-summary">
        <span role="status">{numbers.length} selected · Tap verse numbers</span>
        {fillRange && (
          <button type="button" onClick={fillRange}>
            Fill range
          </button>
        )}
        <button type="button" aria-label="Clear verse selection" onClick={close}>
          <X size={17} />
        </button>
      </div>
      {fillRange && (
        <div className="verse-selection-colors" role="group" aria-label="Highlight selected verses">
          {Object.entries(highlightColors).map(([name, hex]) => (
            <button
              key={name}
              disabled={!ready || saving}
              type="button"
              aria-label={name + ' highlight'}
              onClick={() => void highlight(name as Highlight)}
            >
              <span style={{ backgroundColor: hex }} />
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        aria-label="Copy selected verses"
        data-tooltip="Copy"
        onClick={() => void copy()}
      >
        <Copy size={18} />
      </button>
    </>
  )
}
