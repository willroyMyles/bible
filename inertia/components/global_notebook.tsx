import { NotebookVerse } from './link_passage'
import AddToChain from '~/components/link_dialog'
import { usePanelPresence } from '~/hooks/use_panel_presence'
import { useDraftSave } from '~/hooks/use_draft_save'
import { formatNumber } from '../../shared/format_number.js'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import {
  Highlighter,
  MessageCircleQuestion,
  ArrowUpRight,
  Check,
  NotebookPen,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { newStudyId, useStudy, updateStudy } from '~/hooks/use_study'
import {
  highlightColors,
  passageLabel,
  passageUrl,
  type Annotation,
  type NotebookNote,
  type NotebookSource,
  type SelectedPassage,
  type Translation,
} from '../../shared/reader_study.js'
import { matchesNotebook, notebookItems, noteHref } from '~/lib/notebook'
import { QuestionCard, QuestionComposer } from './study_questions'
import { useLocalSearchActivity } from '~/hooks/use_activity'
import '../css/study.css'

function notebookSource(url: string, title: string) {
  return { title: title.replace(/ - Bible$/, '').slice(0, 300), href: url.slice(0, 2000) }
}

function NoteEditor({
  note,
  onBack,
  onNavigate,
}: {
  note: NotebookNote
  onBack: () => void
  onNavigate?: () => void
}) {
  const { data: study, saving, error } = useStudy()
  const isNew = !study.notebook.some((n) => n.id === note.id)
  const [draft, setDraft] = useState(note)
  const [tags, setTags] = useState(note.tags.join(', '))
  const [deleting, setDeleting] = useState(false)
  const { queue, dirty, failed, flush } = useDraftSave('notebook', note.id)
  // A note can also be edited from another notebook view or browser tab.
  if (!saving && !dirty && !failed && note.updatedAt > draft.updatedAt) {
    setDraft(note)
    setTags(note.tags.join(', '))
  }
  const save = (next: NotebookNote) =>
    queue('note', (data) => ({
      ...data,
      notebook:
        isNew && !data.notebook.some((n) => n.id === next.id)
          ? [next, ...data.notebook]
          : data.notebook.map((n) => (n.id === next.id ? next : n)),
    }))
  const change = (patch: Partial<NotebookNote>) => {
    const next = { ...draft, ...patch, updatedAt: new Date().toISOString() }
    setDraft(next)
    void save(next)
  }
  return (
    <div className="notebook-editor" onBlur={flush}>
      <div className="notebook-editor__toolbar">
        <button className="notebook-text-button" onClick={onBack} disabled={failed}>
          Done
        </button>
        <span className="notebook-save" role="status">
          {failed ? (
            'Not saved'
          ) : saving || dirty ? (
            'Saving…'
          ) : isNew ? (
            'New note'
          ) : (
            <>
              <Check size={13} /> Saved
            </>
          )}
        </span>
      </div>
      {failed && (
        <p className="notebook-error" role="alert">
          {error || 'Your edits could not be saved.'}{' '}
          <button onClick={() => void save(draft)}>Retry save</button>
        </p>
      )}
      <label className="notebook-field notebook-field--writing">
        Notes
        <textarea
          autoFocus
          aria-label="Notes"
          value={draft.text}
          maxLength={100000}
          placeholder="What are you discovering? Write your thoughts, questions, and connections…"
          onChange={(event) => change({ text: event.target.value })}
        />
      </label>
      <label className="notebook-field">
        Note title
        <input
          value={draft.title}
          maxLength={300}
          placeholder="Untitled note"
          onChange={(event) => change({ title: event.target.value })}
        />
      </label>
      {draft.source.href !== '/study-notes' && (
        <Link className="notebook-passage" onClick={onNavigate} href={draft.source.href}>
          <span className="notebook-source">
            <ArrowUpRight size={14} />
            {draft.source.title}
          </span>
          <NotebookVerse href={draft.source.href} quote={draft.quote} />
        </Link>
      )}
      {!isNew && (
        <AddToChain
          target={{ kind: 'Notebook', href: noteHref('note', note.id) }}
          onNavigate={onNavigate}
        />
      )}
      <fieldset className="notebook-colors">
        <legend>Note color</legend>
        <button
          type="button"
          aria-label="No note color"
          aria-pressed={draft.color === ''}
          onClick={() => change({ color: '' })}
        >
          <span className="notebook-color notebook-color--none">
            {draft.color === '' && <Check size={13} />}
          </span>
        </button>
        {Object.entries(highlightColors).map(([color, value]) => (
          <button
            key={color}
            type="button"
            aria-label={`${color} note`}
            aria-pressed={draft.color === color}
            onClick={() => change({ color: color as NotebookNote['color'] })}
          >
            <span className="notebook-color" style={{ background: value }}>
              {draft.color === color && <Check size={13} />}
            </span>
          </button>
        ))}
      </fieldset>
      <label className="notebook-field">
        Tags<span className="notebook-hint">Separate with commas</span>
        <input
          value={tags}
          maxLength={1000}
          placeholder="Faith, Sunday study, questions…"
          onChange={(event) => {
            setTags(event.target.value)
            change({
              tags: [
                ...new Set(
                  event.target.value
                    .split(',')
                    .map((tag) => tag.trim().slice(0, 60))
                    .filter(Boolean)
                ),
              ].slice(0, 100),
            })
          }}
        />
      </label>
      <div className="notebook-delete" hidden={isNew}>
        {deleting ? (
          <>
            <span>Delete this note?</span>
            <button
              onClick={async () => {
                if (
                  await updateStudy((data) => ({
                    ...data,
                    deletedPages: [
                      ...(data.deletedPages ?? []).filter((record) => record.id !== draft.id),
                      { id: draft.id, updatedAt: new Date().toISOString() },
                    ],
                    notebook: data.notebook.filter((n) => n.id !== draft.id),
                  }))
                )
                  onBack()
              }}
            >
              Delete note
            </button>
            <button onClick={() => setDeleting(false)}>Keep note</button>
          </>
        ) : (
          <button onClick={() => setDeleting(true)}>
            <Trash2 size={13} /> Delete note
          </button>
        )}
      </div>
    </div>
  )
}

type Chapter = { book: string; chapter: number; translation: Translation }
type NotebookProps = {
  selected: string
  onSelect: (href: string) => void
  visible?: boolean
  chapter?: Chapter
  reader?: {
    composer: 'annotation' | 'question' | null
    compose: (mode: 'annotation' | 'question', text: string) => void
    annotationText: string
    passage: SelectedPassage | null
    editor: ReactNode
    editAnnotation: (annotation: Annotation) => boolean
  }
  draft?: SelectedPassage | null
  onCloseDraft?: () => void
  onNavigate?: () => void
}

export function Notebook({
  selected,
  onSelect,
  visible = true,
  chapter,
  reader,
  draft,
  onCloseDraft,
  onNavigate,
}: NotebookProps) {
  const { url } = usePage()
  const { data, ready, saving } = useStudy()
  const [newNote, setNewNote] = useState<NotebookNote | null>(null)
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState<NotebookSource | null>(null)
  const [search, setSearch] = useState('')
  const [here, setHere] = useState(!!chapter && !onNavigate)
  const [tag, setTag] = useState('')
  const [color, setColor] = useState('')
  const [limit, setLimit] = useState(50)
  const currentSource = (): NotebookSource =>
    chapter
      ? {
          title: passageLabel(chapter.book, chapter.chapter),
          href: passageUrl(chapter.book, chapter.chapter, chapter.translation),
        }
      : url.startsWith('/study-notes')
        ? { title: 'Notebook', href: '/study-notes' }
        : notebookSource(url, document.title || 'Bible study')
  const showItems = visible || !!selected
  const items = useMemo(() => (showItems ? notebookItems(data) : []), [data, showItems])
  const active = items.find((n) => n.href === selected)
  const pendingNote = newNote && selected === noteHref('note', newNote.id) ? newNote : null
  const editing = active?.type === 'Note' ? active.note : pendingNote
  if (pendingNote && active && !saving) setNewNote(null)
  const tags = [...new Set(items.flatMap((n) => ('tags' in n ? n.tags : [])))].sort()
  const filtered = items.filter((n) => {
    if (tag && (!('tags' in n) || !n.tags.includes(tag))) return false
    if (color && (!('color' in n) || n.color !== color)) return false
    if (here && (chapter || onNavigate)) {
      if (!n.source) return false
      const href = n.source.href.split('#')[0]
      if (chapter) {
        const source = new URL(href, 'https://bible.local')
        if (
          source.pathname !== '/bible' ||
          source.searchParams.get('book') !== chapter.book ||
          Number(source.searchParams.get('chapter')) !== chapter.chapter
        )
          return false
      } else if (href !== url.split('#')[0]) return false
    }
    return matchesNotebook(n, search)
  })
  useLocalSearchActivity(search, filtered.length, 'local', ready && visible)
  function filterChanged() {
    setLimit(50)
    if (selected) onSelect('')
  }
  // Only seed empty drafts. Returning to a tool restores its own edits and formatting.
  const carryText =
    reader?.composer === 'annotation'
      ? reader.annotationText
      : reader?.composer === 'question'
        ? question
        : (editing?.text ?? '')
  function addNote() {
    if (editing && (!pendingNote || active || !carryText || editing.text)) {
      onSelect(noteHref('note', editing.id))
      return
    }
    const passage = reader?.passage
    const note: NotebookNote = {
      id: pendingNote?.id ?? newStudyId(),
      title: '',
      source: passage
        ? {
            title: passageLabel(passage.book, passage.chapter, passage.start, passage.end),
            href: passageUrl(
              passage.book,
              passage.chapter,
              passage.translation,
              passage.start,
              passage.end
            ),
          }
        : currentSource(),
      ...(passage && { quote: passage.quote }),
      text: carryText,
      tags: [],
      color: '',
      updatedAt: new Date().toISOString(),
    }
    setNewNote(note)
    if (note.text)
      void updateStudy((current) => ({
        ...current,
        notebook: [note, ...current.notebook],
      }))
    onSelect(noteHref('note', note.id))
  }
  function closeDraft() {
    setQuestion('')
    setAsking(null)
    onCloseDraft?.()
  }
  // A link or verse marker can target an older entry beyond the visible results.
  if (!visible && !draft && !asking && !selected && !reader?.editor) return null
  const annotating = reader?.composer === 'annotation'
  const questioning = reader ? reader.composer === 'question' : !!asking
  const writing = !!editing && !annotating && !questioning
  const entries = visible ? filtered.slice(0, limit) : []
  if (active && !entries.includes(active)) entries.unshift(active)
  return (
    <div className="notebook-library">
      {(reader || (!editing && !asking)) && (
        <div className="notebook-actions" role="group" aria-label="Create in notebook">
          <button
            className={reader ? undefined : 'notebook-new'}
            disabled={!ready || saving}
            onClick={addNote}
            aria-label="New note"
            aria-pressed={reader ? writing : undefined}
          >
            <Plus size={16} /> {reader ? 'Note' : 'New note'}
          </button>
          {reader && (
            <button
              disabled={!ready}
              aria-label="Annotate passage"
              aria-pressed={annotating}
              onClick={() => reader.compose('annotation', carryText)}
            >
              <Highlighter size={16} /> Annotate
            </button>
          )}
          <button
            disabled={!ready}
            aria-label="Ask a question"
            aria-pressed={reader ? questioning : undefined}
            onClick={() => {
              if (!asking && !draft && !reader?.passage) setAsking(currentSource())
              if (reader && !question) setQuestion(carryText)
              reader?.compose('question', carryText)
            }}
          >
            <MessageCircleQuestion size={16} /> {reader ? 'Question' : 'Ask a question'}
          </button>
        </div>
      )}
      {reader?.editor && <div hidden={!annotating}>{reader.editor}</div>}
      {(draft || asking) && (
        <div hidden={!questioning}>
          <QuestionComposer
            question={question}
            setQuestion={setQuestion}
            availableTags={data.tags}
            draft={draft}
            source={asking ?? currentSource()}
            onCancel={closeDraft}
            onSave={(id) => {
              closeDraft()
              onSelect(noteHref('question', id))
            }}
          />
        </div>
      )}
      {editing && (
        <div hidden={!writing}>
          <NoteEditor
            key={editing.id}
            note={editing}
            onBack={() => onSelect('')}
            onNavigate={onNavigate}
          />
        </div>
      )}
      <label className="notebook-field">
        <span className="sr-only">Search notebook</span>
        <input
          type="search"
          placeholder="Search notebook…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            filterChanged()
          }}
        />
      </label>
      {(chapter || onNavigate) && (
        <div className="notebook-scope" role="group" aria-label="Notebook scope">
          <button
            aria-pressed={!here}
            onClick={() => {
              setHere(false)
              filterChanged()
            }}
          >
            All <span>{formatNumber(items.length)}</span>
          </button>
          <button
            aria-pressed={here}
            onClick={() => {
              setHere(true)
              filterChanged()
            }}
          >
            {chapter ? passageLabel(chapter.book, chapter.chapter) : 'This source'}
          </button>
        </div>
      )}
      {(tag || color || tags.length > 0 || items.some((n) => 'color' in n && n.color)) && (
        <div className="notebook-filters">
          <select
            aria-label="Filter notebook by tag"
            value={tag}
            onChange={(e) => {
              setTag(e.target.value)
              filterChanged()
            }}
          >
            <option value="">All tags</option>
            {tags.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <select
            aria-label="Filter notebook by color"
            value={color}
            onChange={(e) => {
              setColor(e.target.value)
              filterChanged()
            }}
          >
            <option value="">All colors</option>
            {Object.keys(highlightColors).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      )}
      <div className="notebook-entries">
        {ready && !entries.length && !questioning && !annotating && !editing && (
          <div className="notebook-empty">
            <NotebookPen size={28} strokeWidth={1.2} />
            {search || tag || color
              ? 'No matching notes or questions.'
              : here
                ? 'No notes or questions here yet.'
                : 'Write a note or ask a question to start your notebook.'}
          </div>
        )}
        {entries.map((item) => {
          if (item.type === 'Question')
            return (
              <QuestionCard
                availableTags={data.tags}
                key={item.href}
                question={item.question}
                open={!reader?.composer && selected === item.href}
                onOpen={() =>
                  onSelect(!reader?.composer && selected === item.href ? '' : item.href)
                }
                onNavigate={onNavigate}
              />
            )
          if (item === active) return null
          const content = (
            <>
              <span className="notebook-entry__source">
                {item.type} · {new Date(item.updated).toLocaleDateString()}
              </span>
              <strong>
                {'color' in item && item.color && (
                  <span
                    aria-hidden
                    className="notebook-entry__color"
                    style={{ backgroundColor: highlightColors[item.color] }}
                  />
                )}
                {item.type === 'Annotation' ? 'Edit annotation' : item.title}
              </strong>
              {item.text && item.text !== item.title && (
                <span className="notebook-entry__excerpt">{item.text.slice(0, 240)}</span>
              )}
              {'tags' in item && item.tags.length > 0 && (
                <span className="notebook-entry__tags">
                  {item.tags.map((t) => (
                    <span key={t}>#{t}</span>
                  ))}
                </span>
              )}
            </>
          )
          return item.type === 'Note' ? (
            <article key={item.href} className="notebook-entry">
              <button type="button" className="notebook-open" onClick={() => onSelect(item.href)}>
                {content}
              </button>
              {item.source.href !== '/study-notes' && (
                <Link className="notebook-passage" href={item.source.href} onClick={onNavigate}>
                  <span className="notebook-entry__source">{item.source.title}</span>
                  <NotebookVerse href={item.source.href} quote={item.quote} />
                </Link>
              )}
            </article>
          ) : (
            <article className="notebook-entry" key={item.href}>
              <Link
                href={item.href}
                onClick={(event) => {
                  if (item.type === 'Annotation' && reader?.editAnnotation(item.annotation)) {
                    event.preventDefault()
                  } else onNavigate?.()
                }}
              >
                {content}
              </Link>
              {item.type === 'Annotation' && (
                <Link className="notebook-passage" href={item.source.href} onClick={onNavigate}>
                  <span className="notebook-entry__source">
                    {item.title} · {item.annotation.translation.toUpperCase()}
                  </span>
                  <blockquote className="study-annotation-quote">{item.quote}</blockquote>
                </Link>
              )}
              <AddToChain target={{ kind: 'Notebook', href: item.href }} onNavigate={onNavigate} />
            </article>
          )
        })}
        {filtered.length > limit && (
          <button className="notebook-text-button" onClick={() => setLimit(limit + 50)}>
            Show more
          </button>
        )}
      </div>
    </div>
  )
}

export default function GlobalNotebook({
  open,
  selectedId,
  onSelect,
  onClose,
}: {
  open: boolean
  selectedId: string
  onSelect: (href: string) => void
  onClose: () => void
}) {
  const { component, props } = usePage()
  const { selectedBook, chapter, translation } = props as {
    selectedBook?: { id: string }
    chapter?: number
    translation?: Translation
  }
  const book = selectedBook?.id
  const { data, ready, error } = useStudy()
  const context =
    component === 'bible' && book && chapter && translation
      ? { book, chapter, translation }
      : undefined
  const drawer = useRef<HTMLElement>(null)
  const present = usePanelPresence(open, drawer)
  const annotationCount =
    present && context
      ? data.annotations.filter((a) => a.book === book && a.chapter === chapter).length
      : 0
  useEffect(() => {
    if (open) drawer.current?.focus()
  }, [open])
  return (
    <aside
      id="global-notebook"
      className="global-notebook"
      inert={!open}
      aria-hidden={!open}
      aria-label="Global notebook"
      tabIndex={-1}
      ref={drawer}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <header className="global-notebook__header">
        <h2>
          <NotebookPen size={19} /> Notebook
        </h2>
        <button className="app-icon-button" aria-label="Close global notebook" onClick={onClose}>
          <X size={19} />
        </button>
      </header>
      {error && (
        <p className="notebook-error" role="alert">
          {error}
        </p>
      )}
      {!ready && !error && (
        <p className="notebook-empty" role="status">
          Loading your notebook…
        </p>
      )}
      {annotationCount > 0 && book && chapter && (
        <Link
          className="il notebook-chapter"
          href={
            '/study-notes?' +
            new URLSearchParams({ tab: 'annotations', book, chapter: String(chapter) })
          }
          onClick={onClose}
        >
          {formatNumber(annotationCount)} {annotationCount === 1 ? 'annotation' : 'annotations'} in
          this chapter
        </Link>
      )}
      <Notebook
        chapter={context}
        visible={present}
        selected={selectedId}
        onSelect={onSelect}
        onNavigate={onClose}
      />
      <footer className="global-notebook__footer">
        <Link onClick={onClose} href="/study-notes">
          All notes
        </Link>{' '}
        ·{' '}
        <Link onClick={onClose} href="/study-notes?tab=backup">
          Export a backup
        </Link>
        <br />
        Saved in this browser
      </footer>
    </aside>
  )
}
