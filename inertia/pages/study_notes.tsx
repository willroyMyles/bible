import { useLocalSearchActivity } from '~/hooks/use_activity'
import { useState } from 'react'
import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import SermonEditor, { newSermon } from '~/components/sermon_editor'
import StudyQuestions from '~/components/study_questions'
import { useStudy, updateStudy } from '~/hooks/use_study'
import { downloadStudy, studyMarkdown } from '~/lib/study_export'
import {
  mergeStudyBackup,
  parseStudyBackup,
  passageLabel,
  passageUrl,
  type StudyData,
} from '../../shared/reader_study.js'
import '../css/study.css'

const libraryTabs = ['annotations', 'qa', 'sermons', 'history', 'organize', 'backup']

export default function StudyNotes() {
  const { data, ready, saving, error } = useStudy()
  const { url } = usePage()
  const params = new URL(url, 'https://bible.local').searchParams
  const initialTab = params.get('tab') ?? ''
  const [tab, setTab] = useState(libraryTabs.includes(initialTab) ? initialTab : 'annotations')
  const [search, setSearch] = useState('')
  const [setFilter, setSetFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [sermonId, setSermonId] = useState(params.get('note') ?? '')
  const [questionId, setQuestionId] = useState(params.get('note') ?? '')
  const [newSet, setNewSet] = useState('')
  const [message, setMessage] = useState('')
  const [backup, setBackup] = useState<StudyData | null>(null)
  const [restorePreferences, setRestorePreferences] = useState(false)
  const sermons = data.sermons.filter((s) =>
    `${s.title} ${s.speaker} ${s.html.replace(/<[^>]*>/g, ' ')}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )
  const annotations = data.annotations.filter(
    (a) =>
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
      title="Study notes"
      description="Your passages, reflections, and sermon notebook."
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
              {name === 'qa'
                ? 'Q&A'
                : name === 'organize'
                  ? 'Sets & tags'
                  : name[0].toUpperCase() + name.slice(1)}
            </button>
          ))}
        </div>
        <fieldset disabled={!ready} className="study-fieldset">
          <div role="tabpanel" id={`study-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === 'qa' && (
              <StudyQuestions
                questions={data.questions}
                draft={null}
                ready={ready}
                activeId={questionId}
                visible
                onActive={setQuestionId}
                onCloseDraft={() => {}}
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
                {annotations.map((a) => (
                  <article key={a.id}>
                    <div className="study-panel-heading">
                      <Link
                        className="il"
                        href={passageUrl(a.book, a.chapter, a.translation, a.start, a.end)}
                      >
                        {passageLabel(a.book, a.chapter, a.start, a.end)} ·{' '}
                        {a.translation.toUpperCase()}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this annotation?'))
                            void updateStudy((d) => ({
                              ...d,
                              annotations: d.annotations.filter((item) => item.id !== a.id),
                            }))
                        }}
                      >
                        Delete annotation
                      </button>
                    </div>
                    <p className="study-meta">
                      {a.set} ·{' '}
                      {a.color ? `${a.color} ${a.underline ? 'underline' : 'highlight'}` : 'Note'}
                    </p>
                    <blockquote>{a.quote}</blockquote>
                    <p className="study-note-text">{a.note}</p>
                    <div className="study-tags">
                      {a.tags.map((t) => (
                        <button key={t} onClick={() => setTagFilter(t)}>
                          <span
                            style={{ background: data.tags.find((tag) => tag.name === t)?.color }}
                          />
                          {t}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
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
                        <button
                          onClick={() => {
                            if (window.confirm('Delete this sermon note?'))
                              void updateStudy((d) => ({
                                ...d,
                                sermons: d.sermons.filter((item) => item.id !== s.id),
                              }))
                          }}
                        >
                          Delete sermon
                        </button>
                      </article>
                    ))}
                  </div>
                  {sermon && <SermonEditor key={sermon.id} sermon={sermon} />}
                </div>
              </>
            )}
            {tab === 'history' && (
              <div className="study-note-list">
                {!data.history.length && (
                  <p className="study-empty">Your reading history will appear here as you read.</p>
                )}
                {[...data.history]
                  .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                  .map((h) => (
                    <article key={`${h.translation}:${h.book}:${h.chapter}`}>
                      <Link
                        className="il"
                        href={passageUrl(h.book, h.chapter, h.translation, h.verse)}
                      >
                        Resume {passageLabel(h.book, h.chapter, h.verse)} ·{' '}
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
                    <button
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
                  {!data.tags.length && <p>Create tags when annotating a passage.</p>}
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
                          void updateStudy((d) => {
                            const existing = d.tags.find(
                              (t) =>
                                t.name.toLowerCase() === input.toLowerCase() && t.name !== tag.name
                            )
                            const name = existing?.name ?? input
                            return {
                              ...d,
                              tags: d.tags.flatMap((t) =>
                                t.name === tag.name ? (existing ? [] : [{ ...t, name }]) : [t]
                              ),
                              annotations: d.annotations.map((a) =>
                                a.tags.includes(tag.name)
                                  ? {
                                      ...a,
                                      tags: [
                                        ...new Set(a.tags.map((t) => (t === tag.name ? name : t))),
                                      ],
                                      updatedAt: new Date().toISOString(),
                                    }
                                  : a
                              ),
                            }
                          })
                        }}
                      >
                        Rename / merge
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Remove the tag “${tag.name}” from all annotations?`))
                            void updateStudy((d) => ({
                              ...d,
                              tags: d.tags.filter((t) => t.name !== tag.name),
                              annotations: d.annotations.map((a) => ({
                                ...a,
                                tags: a.tags.filter((t) => t !== tag.name),
                              })),
                            }))
                        }}
                      >
                        Remove tag
                      </button>
                    </div>
                  ))}
                </section>
              </div>
            )}
            {tab === 'backup' && (
              <section className="study-backup">
                <h2>Keep a copy of your study</h2>
                <p>
                  Notes stay on this device in this browser. Export JSON for a complete backup, or
                  Markdown for Obsidian and other writing apps. Clearing browser data removes local
                  notes.
                </p>
                <div className="study-actions">
                  <button
                    onClick={() =>
                      downloadStudy(
                        JSON.stringify(data, null, 2),
                        'bible-study-backup.json',
                        'application/json'
                      )
                    }
                  >
                    Export JSON backup
                  </button>
                  <button
                    onClick={() =>
                      downloadStudy(studyMarkdown(data), 'bible-study-notes.md', 'text/markdown')
                    }
                  >
                    Export Markdown
                  </button>
                </div>
                <h3>Restore a backup</h3>
                <p>
                  Import a Bible study JSON backup. Notes merge by identity and latest edit;
                  existing notes are retained.
                </p>
                <label>
                  Choose JSON backup
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      setBackup(null)
                      setMessage('')
                      if (!file) return
                      try {
                        if (file.size > 20 * 1024 * 1024)
                          throw new Error('Choose a backup smaller than 20 MB.')
                        setBackup(parseStudyBackup(JSON.parse(await file.text())))
                      } catch (err) {
                        setMessage(err instanceof Error ? err.message : 'Unable to read backup.')
                      }
                      e.target.value = ''
                    }}
                  />
                </label>
                {backup && (
                  <div>
                    <p>
                      Ready to merge {backup.notebook.length} notebook pages,{' '}
                      {backup.annotations.length} annotations, {backup.sermons.length} sermons,{' '}
                      {backup.questions.length} questions with{' '}
                      {backup.questions.reduce((total, q) => total + q.answers.length, 0)} answers,
                      and {backup.history.length} reading entries.
                    </p>
                    <label className="study-check">
                      <input
                        type="checkbox"
                        checked={restorePreferences}
                        onChange={(e) => setRestorePreferences(e.target.checked)}
                      />
                      Also restore reading preferences
                    </label>
                    <button
                      className="study-primary"
                      onClick={async () => {
                        if (
                          await updateStudy(
                            (d) => ({
                              ...mergeStudyBackup(d, backup),
                              ...(restorePreferences ? { preferences: backup.preferences } : {}),
                            }),
                            'import'
                          )
                        ) {
                          setMessage('Backup merged successfully.')
                          setBackup(null)
                        }
                      }}
                    >
                      Merge backup
                    </button>
                    <button onClick={() => setBackup(null)}>Cancel import</button>
                  </div>
                )}
                <p role="status">{message}</p>
              </section>
            )}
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
