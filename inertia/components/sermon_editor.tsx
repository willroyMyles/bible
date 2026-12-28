import { router } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import AddToChain from '~/components/link_dialog'
import { noteHref } from '~/lib/notebook'
import { useDraftSave } from '~/hooks/use_draft_save'
import { studyLimits } from '../../shared/reader_study.js'
import { useEffect, useRef, useState } from 'react'
import { updateStudy, withReadVerses } from '~/hooks/use_study'
import { downloadStudy, noteMarkdown, sanitizeNote } from '~/lib/study_export'
import {
  passageLabel,
  passageUrl,
  type Sermon,
  type Translation,
  type SelectedPassage,
} from '../../shared/reader_study.js'

export type SermonPassage = {
  book: string
  chapter: number
  translation: Translation
  numbers: number[]
  verses: string[]
}
export default function SermonEditor({
  sermon,
  passage,
  selectedPassage,
  onInsertSelection,
}: {
  sermon: Sermon
  passage?: SermonPassage
  selectedPassage?: SelectedPassage | null
  onInsertSelection?: () => void
}) {
  const editor = useRef<HTMLDivElement>(null)
  const [title, setTitle] = useState(sermon.title)
  const [speaker, setSpeaker] = useState(sermon.speaker)
  const [date, setDate] = useState(sermon.date)
  const [start, setStart] = useState(passage?.numbers[0] ?? 1)
  const [end, setEnd] = useState(passage?.numbers[0] ?? 1)
  const [linkOnly, setLinkOnly] = useState(false)
  const { queue, flush, failed, dirty } = useDraftSave('sermons', sermon.id)
  const [oversized, setOversized] = useState(false)
  const latest = useRef(sermon)
  useEffect(() => {
    if (editor.current) editor.current.innerHTML = sanitizeNote(latest.current.html)
  }, [])
  function save(patch: Partial<Sermon>, read?: Omit<SermonPassage, 'verses'>) {
    if (patch.html !== undefined) {
      setOversized(patch.html.length > studyLimits.html)
      if (patch.html.length > studyLimits.html) return
    }
    latest.current = { ...latest.current, ...patch, updatedAt: new Date().toISOString() }
    const changes = { ...patch, updatedAt: latest.current.updatedAt }
    const write = (data: import('../../shared/reader_study.js').StudyData) => ({
      ...(read ? withReadVerses(data, read, read.numbers) : data),
      sermons: data.sermons.map((s) => (s.id === sermon.id ? { ...s, ...changes } : s)),
    })
    if (read) {
      flush()
      void updateStudy(write)
    } else queue(Object.keys(patch).join(','), write)
  }
  function saveHtml() {
    if (editor.current) save({ html: sanitizeNote(editor.current.innerHTML) })
  }
  function format(command: string, value?: string) {
    editor.current?.focus()
    document.execCommand(command, false, value)
    saveHtml()
  }
  function insertPassage() {
    if (!passage || !editor.current) return
    const { book, chapter, translation, numbers, verses } = passage
    const first = numbers.includes(start) ? start : numbers[0]
    const last = Math.max(first, numbers.includes(end) ? end : first)
    const quote = document.createElement('blockquote')
    if (!linkOnly)
      quote.append(
        document.createTextNode(
          numbers.flatMap((n, i) => (n >= first && n <= last ? [verses[i]] : [])).join(' ') + ' '
        )
      )
    const link = document.createElement('a')
    link.href = passageUrl(book, chapter, translation, first, last)
    link.textContent = `${passageLabel(book, chapter, first, last)} (${translation.toUpperCase()})`
    quote.append(link)
    editor.current.append(quote, document.createElement('p'))
    save(
      { html: sanitizeNote(editor.current.innerHTML) },
      {
        book,
        chapter,
        translation,
        numbers: numbers.filter((n) => n >= first && n <= last),
      }
    )
  }
  return (
    <div className="sermon-editor" onBlur={flush}>
      <AddToChain target={{ kind: 'Notebook', href: noteHref('sermons', sermon.id) }} />
      {oversized && (
        <p role="alert">This note exceeds the save limit. Copy the text before shortening it.</p>
      )}
      {failed && <button onClick={() => save(latest.current)}>Retry saving sermon</button>}
      {dirty && <span role="status">Saving…</span>}
      <label>
        Sermon title
        <input
          value={title}
          maxLength={300}
          onChange={(e) => {
            setTitle(e.target.value)
            save({ title: e.target.value })
          }}
          placeholder="Untitled sermon"
        />
      </label>
      <div className="study-actions">
        <label>
          Speaker
          <input
            value={speaker}
            maxLength={200}
            onChange={(e) => {
              setSpeaker(e.target.value)
              save({ speaker: e.target.value })
            }}
          />
        </label>
        <label>
          Sermon date
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value)
              save({ date: e.target.value })
            }}
          />
        </label>
      </div>
      <div className="sermon-toolbar" role="toolbar" aria-label="Note formatting">
        {(
          [
            ['Bold', 'bold'],
            ['Italic', 'italic'],
            ['Underline', 'underline'],
            ['Bullet list', 'insertUnorderedList'],
            ['Numbered list', 'insertOrderedList'],
          ] as const
        ).map(([label, command]) => (
          <button
            key={command}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => format(command)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => format('formatBlock', 'h2')}
        >
          Heading
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => format('formatBlock', 'blockquote')}
        >
          Quote
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            format('removeFormat')
            format('formatBlock', 'p')
          }}
        >
          Plain text
        </button>
      </div>
      <div
        ref={editor}
        className="sermon-content"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label="Sermon notes"
        aria-multiline="true"
        onInput={saveHtml}
        onClick={(event) => {
          // Contenteditable links normally place the caret instead of navigating.
          if (!(event.target instanceof Element) || !window.getSelection()?.isCollapsed) return
          const href = event.target.closest('a')?.getAttribute('href')
          if (!href?.startsWith('/bible?')) return
          event.preventDefault()
          flush()
          router.visit(href)
        }}
        onPaste={(e) => {
          e.preventDefault()
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
          saveHtml()
        }}
        onDrop={(e) => e.preventDefault()}
      />
      {selectedPassage && (
        <fieldset className="sermon-insert">
          <legend>Selected scripture</legend>
          <Link
            className="notebook-passage"
            href={passageUrl(
              selectedPassage.book,
              selectedPassage.chapter,
              selectedPassage.translation,
              selectedPassage.start,
              selectedPassage.end
            )}
          >
            <blockquote className="study-annotation-quote">{selectedPassage.quote}</blockquote>
            <p className="study-status">
              {passageLabel(
                selectedPassage.book,
                selectedPassage.chapter,
                selectedPassage.start,
                selectedPassage.end
              )}{' '}
              · {selectedPassage.translation.toUpperCase()}
            </p>
          </Link>
          <button
            type="button"
            onClick={() => {
              if (!editor.current) return
              const {
                book,
                chapter,
                translation,
                start: first,
                end: last,
                quote: text,
              } = selectedPassage
              const quote = document.createElement('blockquote')
              const link = document.createElement('a')
              link.href = passageUrl(book, chapter, translation, first, last)
              link.textContent = `${passageLabel(book, chapter, first, last)} (${translation.toUpperCase()})`
              quote.append(document.createTextNode(`${text} `), link)
              editor.current.append(quote, document.createElement('p'))
              save({ html: sanitizeNote(editor.current.innerHTML) }, selectedPassage)
              onInsertSelection?.()
              editor.current.focus()
            }}
          >
            Insert selected scripture
          </button>
        </fieldset>
      )}
      {passage && (
        <fieldset className="sermon-insert">
          <legend>Insert from {passageLabel(passage.book, passage.chapter)}</legend>
          <div className="study-actions">
            <label>
              Insert from verse
              <select
                value={passage.numbers.includes(start) ? start : passage.numbers[0]}
                onChange={(e) => {
                  setStart(Number(e.target.value))
                  setEnd(Number(e.target.value))
                }}
              >
                {passage.numbers.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Insert through verse
              <select
                value={passage.numbers.includes(end) ? end : passage.numbers[0]}
                onChange={(e) => setEnd(Number(e.target.value))}
              >
                {passage.numbers
                  .filter(
                    (n) => n >= (passage.numbers.includes(start) ? start : passage.numbers[0])
                  )
                  .map((n) => (
                    <option key={n}>{n}</option>
                  ))}
              </select>
            </label>
          </div>
          <label className="study-check">
            <input
              type="checkbox"
              checked={linkOnly}
              onChange={(e) => setLinkOnly(e.target.checked)}
            />
            Reference link only
          </label>
          <button type="button" onClick={insertPassage}>
            Insert passage
          </button>
        </fieldset>
      )}
      <div className="study-actions">
        <button
          type="button"
          onClick={() =>
            save({ title, speaker, date, html: sanitizeNote(editor.current?.innerHTML ?? '') })
          }
        >
          Save note now
        </button>
        <button
          type="button"
          onClick={() =>
            downloadStudy(
              `# ${title || 'Untitled sermon'}\n\n${date} · ${speaker}\n\n${noteMarkdown(editor.current?.innerHTML ?? '')}`,
              'sermon-notes.md',
              'text/markdown'
            )
          }
        >
          Export sermon Markdown
        </button>
      </div>
    </div>
  )
}

export function newSermon(): Sermon {
  const today = new Date()
  const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return {
    id: crypto.randomUUID(),
    title: '',
    speaker: '',
    date: localDate,
    html: '',
    updatedAt: today.toISOString(),
  }
}
