import { useEffect, useRef, useState } from 'react'
import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ArrowLeft, ArrowUpRight, Check, NotebookPen, Plus, Trash2, X } from 'lucide-react'
import { useStudy, updateStudy } from '~/hooks/use_study'
import { highlightColors, type NotebookPage } from '../../shared/reader_study.js'
import { matchesSearch, searchSections } from '../../shared/global_search.js'

export function notebookSource(url: string, title: string) {
  return { title: title.replace(/ - Bible$/, '').slice(0, 300), href: url.slice(0, 2000) }
}

function PageEditor({ page, onBack }: { page: NotebookPage; onBack: () => void }) {
  const { saving, error } = useStudy()
  const [draft, setDraft] = useState(page)
  const [tags, setTags] = useState(page.tags.join(', '))
  const [deleting, setDeleting] = useState(false)
  const [failed, setFailed] = useState(false)
  const revision = useRef(0)
  const save = async (next: NotebookPage) => {
    const current = ++revision.current
    const ok = await updateStudy((data) => ({
      ...data,
      notebook: data.notebook.map((n) => (n.id === next.id ? next : n)),
    }))
    if (current === revision.current) setFailed(!ok)
  }
  const change = (patch: Partial<NotebookPage>) => {
    const next = { ...draft, ...patch, updatedAt: new Date().toISOString() }
    setDraft(next)
    void save(next)
  }
  return (
    <div className="notebook-editor">
      <div className="notebook-editor__toolbar">
        <button className="notebook-text-button" onClick={onBack} disabled={failed}>
          <ArrowLeft size={14} /> All pages
        </button>
        <span className="notebook-save" role="status">
          {failed ? (
            'Not saved'
          ) : saving ? (
            'Saving…'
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
      <label className="notebook-field">
        Page title
        <input
          autoFocus
          value={draft.title}
          maxLength={300}
          placeholder="Untitled page"
          onChange={(event) => change({ title: event.target.value })}
        />
      </label>
      <Link className="notebook-source" href={draft.source.href}>
        <ArrowUpRight size={14} />
        <span>{draft.source.title}</span>
      </Link>
      <fieldset className="notebook-colors">
        <legend>Page color</legend>
        <button
          type="button"
          aria-label="No page color"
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
            aria-label={`${color} page`}
            aria-pressed={draft.color === color}
            onClick={() => change({ color: color as NotebookPage['color'] })}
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
      <label className="notebook-field notebook-field--writing">
        Notes
        <textarea
          aria-label="Notes"
          value={draft.text}
          maxLength={100000}
          placeholder="What are you discovering? Write your thoughts, questions, and connections…"
          onChange={(event) => change({ text: event.target.value })}
        />
      </label>
      <div className="notebook-delete">
        {deleting ? (
          <>
            <span>Delete this page?</span>
            <button
              onClick={async () => {
                if (
                  await updateStudy((data) => ({
                    ...data,
                    notebook: data.notebook.filter((n) => n.id !== draft.id),
                  }))
                )
                  onBack()
              }}
            >
              Delete page
            </button>
            <button onClick={() => setDeleting(false)}>Keep page</button>
          </>
        ) : (
          <button onClick={() => setDeleting(true)}>
            <Trash2 size={13} /> Delete page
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
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const { url } = usePage()
  const { data, ready, saving, error } = useStudy()
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState('all')
  const [tag, setTag] = useState('')
  const [color, setColor] = useState('')
  const drawer = useRef<HTMLElement>(null)
  useEffect(() => {
    if (open) drawer.current?.focus()
  }, [open])
  const selected = data.notebook.find((n) => n.id === selectedId)
  const sourceTitle =
    searchSections.find((s) => url.split('?')[0].startsWith(s.href))?.title ?? 'Bible study'
  const currentHref = url.split('#')[0]
  const pages = data.notebook
    .filter(
      (n) =>
        (scope === 'all' || n.source.href.split('#')[0] === currentHref) &&
        (!tag || n.tags.includes(tag)) &&
        (!color || n.color === color) &&
        matchesSearch(`${n.title} ${n.text} ${n.tags.join(' ')} ${n.source.title}`, search)
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const addPage = async () => {
    const source = notebookSource(url, document.title || sourceTitle)
    const page: NotebookPage = {
      id: crypto.randomUUID(),
      title: source.title,
      source,
      text: '',
      tags: [],
      color: '',
      updatedAt: new Date().toISOString(),
    }
    if (await updateStudy((current) => ({ ...current, notebook: [page, ...current.notebook] })))
      onSelect(page.id)
  }
  return (
    <aside
      id="global-notebook"
      className="global-notebook"
      hidden={!open}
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
        <div>
          <span className="notebook-eyebrow">Your study, connected</span>
          <h2>
            <NotebookPen size={19} /> Global notebook
          </h2>
        </div>
        <button className="app-icon-button" aria-label="Close global notebook" onClick={onClose}>
          <X size={19} />
        </button>
      </header>
      {error && !selected && (
        <p className="notebook-error" role="alert">
          {error}
        </p>
      )}
      {!ready && !error && (
        <p className="notebook-empty" role="status">
          Loading your notebook…
        </p>
      )}
      {selected ? (
        <PageEditor key={selected.id} page={selected} onBack={() => onSelect('')} />
      ) : (
        <div className="notebook-library">
          <button
            className="notebook-new"
            disabled={!ready || saving}
            onClick={() => void addPage()}
          >
            <Plus size={17} /> New page from here
          </button>
          <p className="notebook-hint">
            Keep a thought from {sourceTitle}, and return to it from any tab.
          </p>
          <label className="notebook-field">
            <span className="sr-only">Search notebook</span>
            <input
              type="search"
              placeholder="Search pages and tags…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="notebook-scope" role="group" aria-label="Notebook scope">
            <button aria-pressed={scope === 'all'} onClick={() => setScope('all')}>
              All pages <span>{data.notebook.length}</span>
            </button>
            <button aria-pressed={scope === 'here'} onClick={() => setScope('here')}>
              This page
            </button>
          </div>
          <div className="notebook-filters">
            <label>
              <span className="sr-only">Filter notebook by tag</span>
              <select
                aria-label="Filter notebook by tag"
                value={tag}
                onChange={(event) => setTag(event.target.value)}
              >
                <option value="">All tags</option>
                {[...new Set(data.notebook.flatMap((n) => n.tags))].sort().map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter notebook by color</span>
              <select
                aria-label="Filter notebook by color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
              >
                <option value="">All colors</option>
                {Object.keys(highlightColors).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="notebook-pages">
            {ready && !pages.length && (
              <div className="notebook-empty">
                <NotebookPen size={28} strokeWidth={1.2} />
                <h3>
                  {data.notebook.length ? 'No matching pages' : 'One notebook. Every discovery.'}
                </h3>
                <p>
                  {data.notebook.length
                    ? 'Try another search or clear your filters.'
                    : 'Collect notes from anywhere in your library. Give each page a color and tags to connect your ideas.'}
                </p>
              </div>
            )}
            {pages.map((page) => (
              <button
                className="notebook-page"
                key={page.id}
                onClick={() => onSelect(page.id)}
                style={{
                  borderInlineStartColor: page.color
                    ? highlightColors[page.color]
                    : 'var(--line-2)',
                }}
              >
                <strong>{page.title || 'Untitled page'}</strong>
                <span className="notebook-page__excerpt">{page.text || 'Start writing…'}</span>
                <span className="notebook-page__tags">
                  {page.tags.map((t) => (
                    <span key={t}>#{t}</span>
                  ))}
                </span>
                <span className="notebook-page__source">{page.source.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <footer className="global-notebook__footer">
        Saved in this browser · <Link href="/study-notes?tab=backup">Export a backup</Link>
      </footer>
    </aside>
  )
}
