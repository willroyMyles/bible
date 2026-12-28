import HoldDelete from '~/components/hold_delete'
import AddToChain from '~/components/link_dialog'
import { changeStudyTag, studyLimits } from '../../shared/reader_study.js'
import { pendingDrafts, rawStudy } from '~/hooks/use_study'
import { downloadStudy } from '~/lib/study_export'
import { useLocalSearchActivity } from '~/hooks/use_activity'
import { useState } from 'react'
import { Notebook } from '~/components/global_notebook'
import { noteHref } from '~/lib/notebook'
import { router, usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import SermonEditor, { newSermon } from '~/components/sermon_editor'
import StudyAnnotation from '~/components/study_annotation'
import { useStudy, updateStudy } from '~/hooks/use_study'
import BackupPanel from '~/components/study_backup'
import { passageLabel, passageUrl } from '../../shared/reader_study.js'
import '../css/study.css'

const libraryTabs = ['all', 'annotations', 'sermons', 'history', 'organize', 'backup']

export default function StudyNotes() {
  const { data, ready, saving, error } = useStudy()
  const { url } = usePage()
  const params = new URL(url, 'https://bible.local').searchParams
  const initialTab = params.get('tab') ?? ''
  const tab = libraryTabs.includes(initialTab) ? initialTab : 'all'
  const history = data.history.filter((visit) => !visit.progressOnly)
  const id = params.get('note')
  // Older bookmarks used separate tabs for freeform notes and questions.
  const question =
    params.get('question') ?? (initialTab === 'qa' || initialTab === 'questions' ? id : null)
  const selected = question ? noteHref('question', question) : id ? noteHref('note', id) : ''
  const setTab = (next: string) => {
    setSearch('')
    router.replace({ url: '/study-notes?tab=' + next, preserveScroll: true, preserveState: true })
  }
  const [editing, setEditing] = useState('')
  const book = params.get('book')
  const chapter = Number(params.get('chapter'))
  const [search, setSearch] = useState('')
  const [setFilter, setSetFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [sermonId, setSermonId] = useState(params.get('note') ?? '')
  const [newSet, setNewSet] = useState('')
  const sermons = data.sermons.filter((s) =>
    `${s.title} ${s.speaker} ${s.html.replace(/<[^>]*>/g, ' ')}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )
  const annotations = data.annotations.filter(
    (a) =>
      (!book || !chapter || (a.book === book && a.chapter === chapter)) &&
      (!setFilter || a.set === setFilter) &&
      (!tagFilter || a.tags.includes(tagFilter)) &&
      `${a.note} ${a.quote} ${passageLabel(a.book, a.chapter)} ${a.tags.join(' ')}`
        .toLowerCase()
        .includes(search.toLowerCase())
  )
  useLocalSearchActivity(
    search,
    tab === 'sermons' ? sermons.length : annotations.length,
    'local',
    ready && ['sermons', 'annotations'].includes(tab)
  )
  const sermon = data.sermons.find((s) => s.id === sermonId)
  const addSermon = async () => {
    const s = newSermon()
    if (await updateStudy((d) => ({ ...d, sermons: [s, ...d.sermons] }))) setSermonId(s.id)
  }
  return (
    <Page
      title="Notebook"
      description="Notes, questions, answers and saved passages."
      actions={
        <Link className="btn" href="/bible">
          Open Bible
        </Link>
      }
    >
      <div className="study-workspace">
        <p className="study-status" role="status">
          {error
            ? 'Local changes are not saved — see the storage error below.'
            : !ready
              ? 'Opening local notebook…'
              : saving
                ? 'Saving…'
                : 'Saved in this browser · Export a backup to keep a copy.'}
        </p>
        {error && (
          <p role="alert" className="study-error">
            {error}
          </p>
        )}
        <div className="study-tabs" role="tablist" aria-label="Study library">
          {libraryTabs.map((name) => (
            <button
              key={name}
              role="tab"
              tabIndex={tab === name ? 0 : -1}
              aria-selected={tab === name}
              aria-controls={`study-${name}`}
              id={`tab-${name}`}
              onClick={() => setTab(name)}
              onKeyDown={(event) => {
                const tabs = libraryTabs
                const index = tabs.indexOf(name)
                const target =
                  event.key === 'ArrowRight'
                    ? tabs[(index + 1) % tabs.length]
                    : event.key === 'ArrowLeft'
                      ? tabs[(index + tabs.length - 1) % tabs.length]
                      : event.key === 'Home'
                        ? tabs[0]
                        : event.key === 'End'
                          ? tabs.at(-1)
                          : null
                if (target) {
                  event.preventDefault()
                  setTab(target)
                  document.getElementById(`tab-${target}`)?.focus()
                }
              }}
            >
              {name === 'all'
                ? 'All notes'
                : name === 'organize'
                  ? 'Sets & tags'
                  : name[0].toUpperCase() + name.slice(1)}
            </button>
          ))}
        </div>
        {!saving &&
          pendingDrafts().map(({ key, text }) => (
            <p key={key} role="alert">
              An edit could not be confirmed.{' '}
              <button
                onClick={() => downloadStudy(text, 'unsaved-study-edit.json', 'application/json')}
              >
                Download unsaved edit
              </button>
              <button
                onClick={() => {
                  if (window.confirm('Discard this recovery copy?')) {
                    sessionStorage.removeItem(key)
                    window.location.reload()
                  }
                }}
              >
                Discard recovery copy
              </button>
            </p>
          ))}
        {(error || data.sets.length > studyLimits.sets) && (
          <div>
            {data.sets.length > studyLimits.sets && (
              <p role="alert">
                Your study has {data.sets.length} sets. Export a recovery copy, then merge sets in
                Sets &amp; tags to return to {studyLimits.sets} or fewer.
              </p>
            )}
            <button
              className="btn btn--secondary"
              onClick={async () => {
                try {
                  downloadStudy(
                    JSON.stringify(await rawStudy()),
                    'bible-study-recovery.json',
                    'application/json'
                  )
                } catch {
                  window.alert('Could not access local storage. Keep the browser data and retry.')
                }
              }}
            >
              Export raw recovery copy
            </button>
          </div>
        )}
        <fieldset disabled={!ready} className="study-fieldset">
          <div role="tabpanel" id={`study-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === 'all' && (
              <Notebook
                selected={selected}
                onSelect={(href) =>
                  router.replace({
                    url: href || '/study-notes',
                    preserveScroll: true,
                    preserveState: true,
                  })
                }
              />
            )}
            {['annotations', 'sermons'].includes(tab) && (
              <div className="study-library-filter">
                <label>
                  Search notes
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search a passage, note, or speaker"
                  />
                </label>
                {tab === 'annotations' && (
                  <>
                    <label>
                      Annotation set
                      <select
                        aria-label="Annotation set"
                        value={setFilter}
                        onChange={(e) => setSetFilter(e.target.value)}
                      >
                        <option value="">All sets</option>
                        {data.sets.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Filter by tag
                      <select value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
                        <option value="">All tags</option>
                        {data.tags.map((t) => (
                          <option key={t.name}>{t.name}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </div>
            )}
            {tab === 'annotations' && (
              <div className="study-note-list">
                {!annotations.length && (
                  <p className="study-empty">
                    No matching annotations. Open the Bible and select a verse number to save a
                    highlight or note.
                  </p>
                )}
                {book && chapter > 0 && <h2>{passageLabel(book, chapter)}</h2>}
                {(id || (book && chapter > 0)) && (
                  <button onClick={() => setTab('annotations')}>Show all annotations</button>
                )}
                {annotations
                  .filter((a) => !id || a.id === id)
                  .map((a) =>
                    editing === a.id ? (
                      <StudyAnnotation
                        key={a.id}
                        data={data}
                        annotation={a}
                        book={a.book}
                        chapter={a.chapter}
                        translation={a.translation}
                        numbers={[]}
                        verses={[]}
                        selected={a.start}
                        selectedEnd={a.end}
                        selectedQuote={a.quote}
                        onClose={() => setEditing('')}
                      />
                    ) : (
                      <article key={a.id}>
                        <div className="study-panel-heading">
                          <Link
                            className="il"
                            href={passageUrl(a.book, a.chapter, a.translation, a.start, a.end)}
                          >
                            {passageLabel(a.book, a.chapter, a.start, a.end)} ·{' '}
                            {a.translation.toUpperCase()}
                          </Link>
                          <AddToChain
                            target={{ kind: 'Notebook', href: noteHref('annotations', a.id) }}
                          />
                          <button className="il" type="button" onClick={() => setEditing(a.id)}>
                            Edit annotation
                          </button>
                          <HoldDelete
                            item="annotation"
                            onDelete={() =>
                              void updateStudy((d) => ({
                                ...d,
                                annotations: d.annotations.filter((item) => item.id !== a.id),
                              }))
                            }
                          />
                        </div>
                        <p className="study-meta">
                          {a.set} ·{' '}
                          {a.color
                            ? `${a.color} ${a.underline ? 'underline' : 'highlight'}`
                            : 'Note'}
                        </p>
                        <blockquote>
                          <Link
                            className="notebook-passage"
                            href={passageUrl(a.book, a.chapter, a.translation, a.start, a.end)}
                          >
                            {a.quote}
                          </Link>
                        </blockquote>
                        <p className="study-note-text">{a.note}</p>
                        <div className="study-tags">
                          {a.tags.map((t) => (
                            <button key={t} onClick={() => setTagFilter(t)}>
                              <span
                                style={{
                                  background: data.tags.find((tag) => tag.name === t)?.color,
                                }}
                              />
                              {t}
                            </button>
                          ))}
                        </div>
                      </article>
                    )
                  )}
              </div>
            )}
            {tab === 'sermons' && (
              <>
                <button className="study-primary" onClick={() => void addSermon()}>
                  New sermon note
                </button>
                <div className="study-sermons">
                  <div className="study-note-list">
                    {!sermons.length && (
                      <p className="study-empty">
                        Create a sermon note here, or take notes beside an open chapter.
                      </p>
                    )}
                    {sermons.map((s) => (
                      <article key={s.id}>
                        <button
                          className="study-sermon-title"
                          aria-pressed={sermonId === s.id}
                          onClick={() => setSermonId(s.id)}
                        >
                          {s.title || 'Untitled sermon'}
                        </button>
                        <p>
                          {s.date} {s.speaker && `· ${s.speaker}`}
                        </p>
                        <HoldDelete
                          item="sermon note"
                          onDelete={() =>
                            void updateStudy((d) => ({
                              ...d,
                              sermons: d.sermons.filter((item) => item.id !== s.id),
                            }))
                          }
                        />
                      </article>
                    ))}
                  </div>
                  {sermon && <SermonEditor key={sermon.id} sermon={sermon} />}
                </div>
              </>
            )}
            {tab === 'history' && (
              <div className="study-note-list">
                {!history.length && (
                  <p className="study-empty">Your reading history will appear here as you read.</p>
                )}
                {history
                  .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                  .map((h) => (
                    <article key={`${h.translation}:${h.book}:${h.chapter}`}>
                      <Link
                        className="il"
                        href={passageUrl(h.book, h.chapter, h.translation, h.verse, h.endVerse)}
                      >
                        Resume {passageLabel(h.book, h.chapter, h.verse, h.endVerse)} ·{' '}
                        {h.translation.toUpperCase()}
                      </Link>
                      <p>
                        {h.completed.length} verses marked read ·{' '}
                        {new Date(h.updatedAt).toLocaleString()}
                      </p>
                    </article>
                  ))}
              </div>
            )}
            {tab === 'organize' && (
              <div className="study-organize">
                <section>
                  <h2>Annotation sets</h2>
                  <p>Keep separate notes for study, church, a home group, and personal reading.</p>
                  <div className="study-actions">
                    <label>
                      New set name
                      <input
                        value={newSet}
                        maxLength={60}
                        onChange={(e) => setNewSet(e.target.value)}
                      />
                    </label>
                    {data.sets.length >= studyLimits.sets && (
                      <p role="status">
                        Limit of {studyLimits.sets} sets reached. Merge or delete a set to add
                        another.
                      </p>
                    )}
                    <button
                      disabled={data.sets.length >= studyLimits.sets}
                      onClick={() => {
                        const name = newSet.trim()
                        if (name && !data.sets.includes(name)) {
                          void updateStudy((d) => ({ ...d, sets: [...new Set([...d.sets, name])] }))
                          setNewSet('')
                        }
                      }}
                    >
                      Create set
                    </button>
                  </div>
                  {data.sets.map((s) => (
                    <div className="study-manage-row" key={s}>
                      <span>
                        {s} {data.activeSet === s ? '(active)' : ''}
                      </span>
                      <button onClick={() => void updateStudy((d) => ({ ...d, activeSet: s }))}>
                        Use set
                      </button>
                      <button
                        onClick={() => {
                          const name = window
                            .prompt('Rename annotation set', s)
                            ?.trim()
                            .slice(0, 60)
                          if (name && name !== s && !data.sets.includes(name))
                            void updateStudy((d) => ({
                              ...d,
                              sets: d.sets.map((item) => (item === s ? name : item)),
                              activeSet: d.activeSet === s ? name : d.activeSet,
                              annotations: d.annotations.map((a) =>
                                a.set === s
                                  ? { ...a, set: name, updatedAt: new Date().toISOString() }
                                  : a
                              ),
                            }))
                        }}
                      >
                        Rename
                      </button>
                      <button
                        disabled={data.sets.length === 1}
                        onClick={() => {
                          const target = window
                            .prompt(
                              'Move annotations into which existing set?',
                              data.sets.find((item) => item !== s)
                            )
                            ?.trim()
                          if (!target || target === s || !data.sets.includes(target)) return
                          void updateStudy((d) => ({
                            ...d,
                            sets: d.sets.filter((item) => item !== s),
                            activeSet: d.activeSet === s ? target : d.activeSet,
                            annotations: d.annotations.map((a) =>
                              a.set === s
                                ? { ...a, set: target, updatedAt: new Date().toISOString() }
                                : a
                            ),
                          }))
                        }}
                      >
                        Merge set
                      </button>
                      <button
                        disabled={data.sets.length === 1}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete “${s}” and its ${data.annotations.filter((a) => a.set === s).length} annotations? Export a backup first if you want to keep them.`
                            )
                          )
                            void updateStudy((d) => ({
                              ...d,
                              sets: d.sets.filter((item) => item !== s),
                              activeSet:
                                d.activeSet === s
                                  ? d.sets.find((item) => item !== s)!
                                  : d.activeSet,
                              annotations: d.annotations.filter((a) => a.set !== s),
                            }))
                        }}
                      >
                        Delete set
                      </button>
                    </div>
                  ))}
                </section>
                <section>
                  <h2>Tags</h2>
                  <p>Rename to an existing tag to merge them. Removing a tag keeps the notes.</p>
                  {!data.tags.length && (
                    <p>Create tags on annotations, questions, chains or links.</p>
                  )}
                  {data.tags.map((tag) => (
                    <div className="study-manage-row" key={tag.name}>
                      <label>
                        {tag.name}
                        <input
                          type="color"
                          aria-label={`Color for ${tag.name}`}
                          value={tag.color}
                          onChange={(e) => {
                            const color = e.target.value
                            void updateStudy((d) => ({
                              ...d,
                              tags: d.tags.map((t) => (t.name === tag.name ? { ...t, color } : t)),
                            }))
                          }}
                        />
                      </label>
                      <button
                        onClick={() => {
                          const input = window
                            .prompt('Rename or merge tag', tag.name)
                            ?.trim()
                            .slice(0, 60)
                          if (!input || input === tag.name) return
                          const updatedAt = new Date().toISOString()
                          void updateStudy((d) => changeStudyTag(d, tag.name, input, updatedAt))
                        }}
                      >
                        Rename / merge
                      </button>
                      <button
                        onClick={() => {
                          if (
                            window.confirm(
                              `Remove the tag “${tag.name}” from all annotations, questions, chains and links?`
                            )
                          ) {
                            const updatedAt = new Date().toISOString()
                            void updateStudy((d) => changeStudyTag(d, tag.name, null, updatedAt))
                          }
                        }}
                      >
                        Remove tag
                      </button>
                    </div>
                  ))}
                </section>
              </div>
            )}
            {tab === 'backup' && <BackupPanel />}
          </div>
        </fieldset>
        <p className="study-credit">
          Reading and notebook features adapted from{' '}
          <a
            className="il"
            href="https://github.com/DaveWyborn/scripture-scribbles"
            target="_blank"
            rel="noreferrer"
          >
            Scripture Scribbles
          </a>{' '}
          ·{' '}
          <a className="il" href="/licenses/scripture-scribbles.txt">
            MIT license
          </a>
        </p>
      </div>
    </Page>
  )
}
StudyNotes.layout = [AppLayout]
