import { usePage } from '@inertiajs/react'
import { readReaderState } from '~/hooks/use_reader_workspace'
import { planUrl } from '../../shared/reading_plan.js'
import ReadingMap from '~/components/reading_map'
import { useEffect, useMemo, useState } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { ArrowUpRight, BookOpen, Download, Clock3, NotebookPen, Activity } from 'lucide-react'
import LogReading from '~/components/log_reading'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import { latestNote, noteHref, questionSource } from '~/lib/notebook'
import { latestPlan, usePlanProgress } from '~/hooks/use_plan_progress'
import { useStudy } from '~/hooks/use_study'
import { recordActivity, useActivity } from '~/hooks/use_activity'
import { downloadStudy } from '~/lib/study_export'
import {
  studyMetrics,
  type DashboardLibrary,
  type Metric,
  type MetricGroup,
} from '../../shared/dashboard.js'
import {
  activityMetrics,
  dayOffset,
  localDay,
  type ActivityEvent,
} from '../../shared/study_activity.js'
import { passageLabel, passageUrl } from '../../shared/reader_study.js'
import '~/css/dashboard.css'

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format
function format(metric: Pick<Metric, 'value' | 'unit'>) {
  if (metric.value === null) return 'Unavailable'
  if (metric.unit === 'percent') return `${number(metric.value)}%`
  if (metric.unit === 'bytes')
    return metric.value >= 1048576
      ? `${number(metric.value / 1048576)} MB`
      : `${number(metric.value / 1024)} KB`
  if (metric.unit === 'seconds') {
    const seconds = Math.floor(metric.value)
    return seconds >= 3600
      ? `${number(Math.floor(seconds / 3600))}h ${Math.floor((seconds % 3600) / 60)}m`
      : seconds >= 60
        ? `${Math.floor(seconds / 60)}m ${seconds % 60}s`
        : `${seconds}s`
  }
  return number(metric.value)
}
function Metrics({ group }: { group: MetricGroup }) {
  return (
    <section className="dashboard-panel" aria-label={group.title}>
      <div className="dashboard-section-title">
        <h3>{group.title}</h3>
        <p>{group.description}</p>
      </div>
      <dl className="dashboard-metrics">
        {group.metrics.map((metric) => (
          <div key={metric.label}>
            <dt>{metric.label}</dt>
            <dd>{format(metric)}</dd>
            {metric.detail && <small>{metric.detail}</small>}
          </div>
        ))}
      </dl>
    </section>
  )
}
function Distribution({
  title,
  values,
}: {
  title: string
  values: { label: string; value: number }[]
}) {
  const max = Math.max(1, ...values.map((v) => v.value))
  return (
    <section className="dashboard-panel">
      <h3>{title}</h3>
      {values.length ? (
        <ul className="dashboard-distribution">
          {values.map((item) => (
            <li key={item.label}>
              <span>{item.label}</span>
              <strong>{number(item.value)}</strong>
              <progress
                max={max}
                value={item.value}
                aria-label={`${item.label}: ${number(item.value)}`}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="dashboard-muted">
          No tags yet. Add tags to your annotations to see their use here.
        </p>
      )}
    </section>
  )
}
const views = ['Overview', 'Reading', 'Notebook', 'Activity', 'Library'] as const

export default function Dashboard({ library }: { library: DashboardLibrary }) {
  const study = useStudy()
  const activity = useActivity()
  const initialPlan =
    new URL(usePage().url, 'https://bible.local').searchParams.get('reading') === 'chronological'
  const [view, setView] = useState<(typeof views)[number]>(initialPlan ? 'Reading' : 'Overview')
  const [range, setRange] = useState(30)
  const [bookSearch, setBookSearch] = useState('')
  const [bookFilter, setBookFilter] = useState('all')
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const personal = useMemo(() => studyMetrics(study.data, library), [study.data, library])
  const recorded = useMemo(
    () => activityMetrics(activity.data, range, now),
    [activity.data, range, now]
  )
  const latest = study.lastVisit
  const inPlan =
    latest && readReaderState('last-passage', '') === planUrl(latest, latest.translation)
  const progress = usePlanProgress()
  const activePlan = latestPlan(progress.data)
  const recentNote = useMemo(() => latestNote(study.data), [study.data])
  const unanswered = study.data.questions.find((q) => !q.answers.length)
  const period = range ? `Last ${range} days` : 'All recorded time'
  const chapterMetric = personal.groups[0].metrics.find((m) => m.label === 'Chapters completed')!
  const verseMetric = personal.groups[0].metrics.find((m) => m.label === 'Verse coverage')!
  const time = recorded.counts.seconds ?? 0
  const days = Array.from({ length: range || 90 }, (_, i) => dayOffset(now, i + 1 - (range || 90)))
  const maxTime = Math.max(60, ...days.map((date) => activity.data.days[date]?.counts.seconds ?? 0))
  const books = personal.coverage.filter(
    (b) =>
      b.name.toLowerCase().includes(bookSearch.toLowerCase()) &&
      (bookFilter === 'all' ||
        bookFilter === b.testament ||
        (bookFilter === 'started' && b.verses > 0) ||
        (bookFilter === 'complete' && b.completed === b.chapters) ||
        (bookFilter === 'unread' && b.verses === 0))
  )
  const change = (key: ActivityEvent) => {
    if (!range) return 'All recorded time'
    const current = recorded.counts[key] ?? 0
    const prior = recorded.comparison[key] ?? 0
    if (!prior)
      return current
        ? 'No recorded activity in previous period'
        : 'No recorded activity in either period'
    const delta = ((current - prior) / prior) * 100
    return `${delta > 0 ? '+' : ''}${number(delta)}% vs previous ${range} days`
  }
  const exportReport = (csv: boolean) => {
    const scopes = [
      ...personal.groups.map((group) => ({ ...group, scope: 'Current saved notebook' })),
      ...recorded.groups.map((group) => ({
        ...group,
        scope:
          group.title === 'Discovery since tracking began'
            ? 'Since tracking began'
            : group.title === 'Study rhythm'
              ? 'Mixed; see metric definitions'
              : period,
      })),
      ...library.groups.map((group) => ({ ...group, scope: 'Current library' })),
      ...library.translations.map((t) => ({
        title: t.name,
        description: 'Bundled source text',
        metrics: t.metrics,
        scope: 'Current library',
      })),
    ]
    const quote = (value: unknown) => {
      const text = String(value ?? '')
      return `"${(/^[=+\-@\t\r]/.test(text) ? "'" : '') + text.replace(/"/g, '""')}"`
    }
    const rows: unknown[][] = [
      ['Scope', 'Group', 'Metric', 'Value', 'Unit', 'Definition'],
      ['Metadata', 'Report', 'Exported at', new Date().toISOString(), '', 'UTC'],
      [
        'Metadata',
        'Report',
        'Timezone',
        Intl.DateTimeFormat().resolvedOptions().timeZone,
        '',
        'Browser timezone',
      ],
      [
        'Metadata',
        'Report',
        'Period start',
        range ? dayOffset(now, 1 - range) : activity.data.startedAt,
        '',
        period,
      ],
      ['Metadata', 'Report', 'Period end', localDay(now), '', 'Inclusive local date'],
    ]
    if (range)
      Object.entries(recorded.comparison).forEach(([key, value]) =>
        rows.push([
          `Previous ${range} days`,
          'Comparison',
          key,
          value,
          key === 'seconds' ? 'seconds' : 'count',
          `${dayOffset(now, 1 - range * 2)} through ${dayOffset(now, -range)}`,
        ])
      )
    scopes.forEach((g) =>
      g.metrics.forEach((m) =>
        rows.push([
          g.scope,
          g.title,
          m.label,
          m.value ?? 'Unavailable',
          m.unit ?? 'count',
          m.detail ?? g.description,
        ])
      )
    )
    personal.coverage.forEach((b) => {
      for (const key of ['total', 'verses', 'visited', 'completed', 'percent'] as const)
        rows.push([
          'Current saved notebook',
          `Book: ${b.name}`,
          key,
          b[key],
          key === 'percent' ? 'percent' : 'count',
          'Unique progress across translations',
        ])
    })
    personal.translationProgress.forEach((t) => {
      for (const key of ['opened', 'verses', 'total', 'percent', 'annotations'] as const)
        rows.push([
          'Current saved notebook',
          `Translation: ${t.name}`,
          key,
          t[key],
          key === 'percent' ? 'percent' : 'count',
          'Progress within this translation',
        ])
    })
    for (const [group, values] of Object.entries({
      Sets: personal.sets,
      Tags: personal.tags,
      Highlights: personal.colors,
    }))
      values.forEach((v) =>
        rows.push([
          'Current saved notebook',
          group,
          v.label,
          v.value,
          'count',
          'Current annotations',
        ])
      )
    recorded.usage.forEach((t) => {
      for (const key of ['views', 'seconds', 'searches'] as const)
        rows.push([
          period,
          t.label,
          key,
          t[key],
          key === 'seconds' ? 'seconds' : 'count',
          'Recorded tool use',
        ])
    })
    recorded.selected.forEach(([day, data]) =>
      Object.entries(data.counts).forEach(([key, value]) =>
        rows.push([
          period,
          day,
          key,
          value,
          key === 'seconds' ? 'seconds' : 'count',
          'Recorded daily activity',
        ])
      )
    )
    recorded.hours.forEach((seconds, hour) =>
      rows.push([period, 'Hour of day', hour, seconds, 'seconds', 'Local time at capture'])
    )
    const report = {
      schema: 1,
      exportedAt: new Date().toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      period,
      periodStart: range ? dayOffset(now, 1 - range) : activity.data.startedAt,
      periodEnd: localDay(now),
      comparison: range
        ? {
            start: dayOffset(now, 1 - range * 2),
            end: dayOffset(now, -range),
            counts: recorded.comparison,
          }
        : null,
      trackingStartedAt: activity.data.startedAt,
      definitions:
        'Saved notebook and library are current totals. Activity is local to this browser; foreground time pauses after 60 seconds without input. Backups and deleted records do not reconstruct past activity. This is a metrics report, not a restorable notebook backup.',
      groups: scopes,
      books: personal.coverage,
      translations: personal.translationProgress,
      sets: personal.sets,
      tags: personal.tags,
      colors: personal.colors,
      tools: recorded.usage,
      hours: recorded.hours,
      days: Object.fromEntries(recorded.selected),
    }
    downloadStudy(
      csv
        ? rows.map((row) => row.map(quote).join(',')).join('\r\n')
        : JSON.stringify(report, null, 2),
      `bible-metrics-${localDay(now)}.${csv ? 'csv' : 'json'}`,
      csv ? 'text/csv;charset=utf-8' : 'application/json'
    )
    void recordActivity({ event: 'metricExports' })
  }
  const ready = study.ready && activity.ready
  const panels = (groups: MetricGroup[]) => (
    <div className="dashboard-sections">
      {groups.map((group) => (
        <Metrics key={group.title} group={group} />
      ))}
    </div>
  )
  return (
    <Page
      title="Study dashboard"
      description="Your reading, reflections, and discoveries — gathered in one place."
      actions={
        <>
          <LogReading
            editions={library.translations}
            book={latest?.book ?? 'genesis'}
            chapter={latest?.chapter ?? 1}
            translation={latest?.translation ?? 'kjv'}
          />
          <Link
            className="btn btn--primary"
            href={
              inPlan
                ? planUrl(latest, latest.translation)
                : latest
                  ? passageUrl(
                      latest.book,
                      latest.chapter,
                      latest.translation,
                      latest.verse,
                      latest.endVerse
                    )
                  : '/bible'
            }
          >
            <BookOpen size={15} />
            {latest
              ? 'Continue reading · ' +
                passageLabel(latest.book, latest.chapter, latest.verse, latest.endVerse) +
                ' · ' +
                latest.translation.toUpperCase()
              : 'Open Bible'}
            <ArrowUpRight size={14} />
          </Link>
        </>
      }
    >
      <div className="dashboard">
        <div className="dashboard-meta">
          <span>
            <span className="dashboard-dot" />
            {study.error || activity.error
              ? 'Some local data is unavailable'
              : ready
                ? 'Saved in this browser'
                : 'Opening local data'}
          </span>
          <span>Personal totals + recorded activity + library coverage</span>
        </div>
        {study.error && (
          <p className="dashboard-error" role="alert">
            {study.error}
          </p>
        )}
        {activity.error && (
          <p className="dashboard-error" role="alert">
            {activity.error}
          </p>
        )}
        {(!study.ready || !activity.ready) && (
          <p role="status" className="dashboard-panel">
            {study.error || activity.error
              ? 'Some personal metrics are unavailable. Library counts are still accessible below.'
              : 'Opening your saved notebook and activity…'}
          </p>
        )}
        <div className="dashboard-toolbar">
          <div className="dashboard-tabs" role="group" aria-label="Dashboard sections">
            {views.map((name) => (
              <button key={name} aria-pressed={view === name} onClick={() => setView(name)}>
                {name}
              </button>
            ))}
          </div>
          <label className="dashboard-range">
            Activity period
            <select
              aria-label="Activity period"
              value={range}
              onChange={(event) => setRange(Number(event.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={0}>All time</option>
            </select>
          </label>
        </div>
        {view === 'Reading' && study.ready && (
          <ReadingMap editions={library.translations} initialPlan={initialPlan} />
        )}
        {view === 'Overview' && (
          <>
            <section className="study-next" aria-label="Continue studying">
              {activePlan ? (
                <Link href={activePlan.href}>
                  <span>Continue plan</span>
                  <strong>{activePlan.title}</strong>
                </Link>
              ) : (
                <Link href="/study-plans">
                  <span>Study plans</span>
                  <strong>Choose a plan</strong>
                </Link>
              )}
              <Link href={recentNote?.href ?? '/study-notes'}>
                <span>{recentNote ? 'Recent note' : 'Notebook'}</span>
                <strong>{recentNote?.title ?? 'Open notebook'}</strong>
              </Link>
              {unanswered ? (
                <Link href={noteHref('question', unanswered.id)}>
                  <span>Open question</span>
                  <strong>{unanswered.question}</strong>
                </Link>
              ) : (
                <Link href="/devotionals">
                  <span>Devotionals</span>
                  <strong>Read a reflection</strong>
                </Link>
              )}
            </section>
            <section className="dashboard-headlines" aria-label="At a glance">
              <article>
                <BookOpen size={18} />
                <span>Chapters completed</span>
                <strong>
                  {study.ready ? format(chapterMetric) : '—'}
                  <small>/ {number(personal.coverage.reduce((n, b) => n + b.chapters, 0))}</small>
                </strong>
                <p>
                  {study.ready
                    ? `${format(verseMetric)} of KJV verse positions marked`
                    : 'Waiting for notebook'}
                </p>
              </article>
              <article>
                <Clock3 size={18} />
                <span>Active study time</span>
                <strong>{activity.ready ? format({ value: time, unit: 'seconds' }) : '—'}</strong>
                <p>{change('seconds')}</p>
              </article>
              <article>
                <NotebookPen size={18} />
                <span>Written reflections</span>
                <strong>
                  {study.ready
                    ? number(
                        study.data.annotations.filter((a) => a.note.trim()).length +
                          study.data.notebook.length +
                          study.data.sermons.length +
                          study.data.questions.length
                      )
                    : '—'}
                </strong>
                <p>Notes, annotations, sermons & questions</p>
              </article>
              <article>
                <Activity size={18} />
                <span>Current study streak</span>
                <strong>
                  {activity.ready ? recorded.streak : '—'}
                  <small>days</small>
                </strong>
                <p>
                  {number(recorded.activeDays)} active days · {period.toLowerCase()}
                </p>
              </article>
            </section>
            {study.ready && !study.data.history.length && !study.data.annotations.length && (
              <div className="dashboard-welcome">
                <h2>Start with a passage.</h2>
                <p>
                  Read a chapter, mark the verses you’ve read, or save a reflection. Your dashboard
                  grows from your actual study.
                </p>
                <Link className="il" href="/bible">
                  Begin in Genesis <ArrowUpRight size={14} />
                </Link>
              </div>
            )}
          </>
        )}
        {(view === 'Overview' || view === 'Activity') && activity.ready && (
          <section className="dashboard-panel dashboard-trend" aria-label="Daily study time">
            <div className="dashboard-section-title dashboard-row">
              <div>
                <h2>A little time, day by day</h2>
                <p>
                  {range ? period : 'Most recent 90 days'} · active time, measured in this browser
                </p>
              </div>
              <strong>
                {format({ value: time, unit: 'seconds' })}
                <small>{period.toLowerCase()}</small>
              </strong>
            </div>
            <div className="dashboard-chart" aria-label="Daily active study time">
              {days.map((day) => {
                const seconds = activity.data.days[day]?.counts.seconds ?? 0
                return (
                  <div
                    className="dashboard-chart-day"
                    key={day}
                    tabIndex={0}
                    aria-label={`${day}: ${format({ value: seconds, unit: 'seconds' })}`}
                    title={`${day}: ${format({ value: seconds, unit: 'seconds' })}`}
                  >
                    <span
                      style={{ height: `${seconds ? Math.max(3, (seconds / maxTime) * 100) : 1}%` }}
                      data-active={seconds > 0}
                    />
                  </div>
                )
              })}
            </div>
            <div className="dashboard-chart-axis">
              <span>{days[0]}</span>
              <span>
                {time
                  ? 'Focus time pauses after one minute without input'
                  : 'No active time recorded in this period yet'}
              </span>
              <span>{days.at(-1)}</span>
            </div>
          </section>
        )}
        {view === 'Overview' && study.ready && (
          <div className="dashboard-two-column">
            <section className="dashboard-panel">
              <div className="dashboard-section-title">
                <h2>Return to the Word</h2>
                <p>Your most recently saved reading positions</p>
              </div>
              {personal.recent.length ? (
                <ul className="dashboard-recent">
                  {personal.recent.map((visit) => (
                    <li key={`${visit.translation}:${visit.book}:${visit.chapter}`}>
                      <Link
                        href={passageUrl(
                          visit.book,
                          visit.chapter,
                          visit.translation,
                          visit.verse,
                          visit.endVerse
                        )}
                      >
                        <span>
                          <strong>{passageLabel(visit.book, visit.chapter, visit.verse)}</strong>
                          <small>
                            {visit.translation.toUpperCase()} ·{' '}
                            {new Date(visit.updatedAt).toLocaleDateString()}
                          </small>
                        </span>
                        <ArrowUpRight size={16} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="dashboard-muted">Your reading positions will appear here.</p>
              )}
            </section>
            <section className="dashboard-panel">
              <div className="dashboard-section-title">
                <h2>Questions to revisit</h2>
                <p>
                  {number(study.data.questions.filter((q) => !q.answers.length).length)} questions
                  without a saved answer
                </p>
              </div>
              {personal.unanswered.length ? (
                <ul className="dashboard-recent">
                  {personal.unanswered.map((q) => (
                    <li key={q.id}>
                      <Link href={noteHref('question', q.id)}>
                        <span>
                          <strong>{q.question}</strong>
                          <small>{questionSource(q).title}</small>
                        </span>
                        <ArrowUpRight size={16} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="dashboard-muted">
                  No unanswered questions. Save a question from a passage whenever something invites
                  a closer look.
                </p>
              )}
              <Link className="il" href="/study-notes">
                Open notebook <ArrowUpRight size={14} />
              </Link>
            </section>
          </div>
        )}
        {(view === 'Reading' || view === 'Overview') && study.ready && (
          <>
            {view === 'Overview'
              ? panels(personal.groups.slice(0, 1))
              : panels(personal.groups.slice(0, 3))}
            <section className="dashboard-panel">
              <div className="dashboard-section-title">
                <h2>Book by book</h2>
                <p>All-time saved progress · a visit is not a completed reading</p>
              </div>
              <div className="dashboard-book-controls">
                <label>
                  Find a book
                  <input
                    type="search"
                    value={bookSearch}
                    onChange={(e) => setBookSearch(e.target.value)}
                    placeholder="Genesis, Psalms, John…"
                  />
                </label>
                <label>
                  Show
                  <select value={bookFilter} onChange={(e) => setBookFilter(e.target.value)}>
                    <option value="all">All books</option>
                    <option value="old">Old Testament</option>
                    <option value="new">New Testament</option>
                    <option value="started">Verses marked</option>
                    <option value="complete">Completed books</option>
                    <option value="unread">No verses marked</option>
                  </select>
                </label>
                <span>{books.length} books</span>
              </div>
              <div
                className="dashboard-table-scroll dashboard-books"
                tabIndex={0}
                role="region"
                aria-label="Book progress table"
              >
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Book</th>
                      <th scope="col">Chapters opened</th>
                      <th scope="col">Chapters complete</th>
                      <th scope="col">Verses marked</th>
                      <th scope="col">Coverage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {books.map((book) => (
                      <tr key={book.id}>
                        <th scope="row">
                          <Link href={`/bible?book=${book.id}&chapter=1`}>{book.name}</Link>
                        </th>
                        <td>
                          {book.visited} / {book.chapters}
                        </td>
                        <td>
                          {book.completed} / {book.chapters}
                        </td>
                        <td>
                          {number(book.verses)} / {number(book.total)}
                        </td>
                        <td>
                          <div className="dashboard-coverage">
                            <progress
                              aria-label={`${book.name} verse coverage`}
                              max={100}
                              value={book.percent}
                            />
                            <span>{number(book.percent)}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!books.length && <p className="dashboard-muted">No books match these filters.</p>}
              </div>
            </section>
          </>
        )}
        {view === 'Reading' && study.ready && (
          <section className="dashboard-panel">
            <div className="dashboard-section-title">
              <h2>Reading across translations</h2>
              <p>
                Counts use each translation’s actual verse numbering. Switching translations does
                not duplicate overall chapter progress.
              </p>
            </div>
            <div
              className="dashboard-table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Translation progress"
            >
              <table>
                <thead>
                  <tr>
                    <th>Translation</th>
                    <th>Chapters opened</th>
                    <th>Verses marked</th>
                    <th>Coverage</th>
                    <th>Annotations</th>
                  </tr>
                </thead>
                <tbody>
                  {personal.translationProgress.map((t) => (
                    <tr key={t.code}>
                      <th scope="row">
                        <Link href={passageUrl('genesis', 1, t.code)}>{t.name}</Link>
                      </th>
                      <td>{number(t.opened)}</td>
                      <td>
                        {number(t.verses)} / {number(t.total)}
                      </td>
                      <td>{number(t.percent)}%</td>
                      <td>{number(t.annotations)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {view === 'Notebook' && study.ready && (
          <>
            {panels(personal.groups.slice(3))}
            <div className="dashboard-three-column">
              <Distribution title="Annotations by set" values={personal.sets} />
              <Distribution title="Annotations by tag" values={personal.tags} />
              <Distribution title="Highlight colors" values={personal.colors} />
            </div>
          </>
        )}
        {view === 'Activity' && activity.ready && (
          <>
            <div className="dashboard-period-summary">
              {(['views', 'searches', 'sessions'] as const).map((key) => (
                <article key={key}>
                  <span>
                    {key === 'views'
                      ? 'Page views'
                      : key === 'searches'
                        ? 'Search result views'
                        : 'Sessions started'}
                  </span>
                  <strong>{number(recorded.counts[key] ?? 0)}</strong>
                  <small>{change(key)}</small>
                </article>
              ))}
            </div>
            {panels(recorded.groups)}
            <section className="dashboard-panel">
              <div className="dashboard-section-title">
                <h2>Where your study takes you</h2>
                <p>Tool use · {period.toLowerCase()}</p>
              </div>
              <div
                className="dashboard-table-scroll"
                tabIndex={0}
                role="region"
                aria-label="Tool usage"
              >
                <table>
                  <thead>
                    <tr>
                      <th>Tool</th>
                      <th>Page views</th>
                      <th>Active time</th>
                      <th>Searches</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recorded.usage.map((tool) => (
                      <tr key={tool.id}>
                        <th scope="row">{tool.label}</th>
                        <td>{number(tool.views)}</td>
                        <td>{format({ value: tool.seconds, unit: 'seconds' })}</td>
                        <td>{number(tool.searches)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="dashboard-panel">
              <div className="dashboard-section-title">
                <h2>Your hours of study</h2>
                <p>
                  Active time by local hour when captured. Travel or a timezone change can mix local
                  timezones.
                </p>
              </div>
              <ol className="dashboard-hours">
                {recorded.hours.map((seconds, hour) => (
                  <li key={hour}>
                    <span>{String(hour).padStart(2, '0')}:00</span>
                    <progress
                      max={Math.max(1, ...recorded.hours)}
                      value={seconds}
                      aria-label={`${hour}:00 active time`}
                    />
                    <strong>{format({ value: seconds, unit: 'seconds' })}</strong>
                  </li>
                ))}
              </ol>
            </section>
            <details className="dashboard-panel">
              <summary>
                Daily activity ledger ({number(recorded.selected.length)} recorded days)
              </summary>
              <div
                className="dashboard-table-scroll"
                tabIndex={0}
                role="region"
                aria-label="Daily activity ledger"
              >
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Active time</th>
                      <th>Page views</th>
                      <th>Sessions</th>
                      <th>Searches</th>
                      <th>Verses marked</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...recorded.selected].reverse().map(([date, day]) => (
                      <tr key={date}>
                        <th scope="row">{date}</th>
                        <td>{format({ value: day.counts.seconds ?? 0, unit: 'seconds' })}</td>
                        <td>{number(day.counts.views ?? 0)}</td>
                        <td>{number(day.counts.sessions ?? 0)}</td>
                        <td>{number(day.counts.searches ?? 0)}</td>
                        <td>{number(day.counts.versesMarked ?? 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!recorded.selected.length && <p>No activity in this period.</p>}
              </div>
            </details>
          </>
        )}
        {view === 'Library' && (
          <>
            {panels(library.groups)}
            {library.namesUpdatedAt && (
              <p className="dashboard-muted">
                Names last imported {new Date(library.namesUpdatedAt).toLocaleString()}.
              </p>
            )}
            <details className="dashboard-panel">
              <summary>Text inventory for all {library.translations.length} translations</summary>
              <div className="dashboard-sections">
                {library.translations.map((t) => (
                  <Metrics
                    key={t.code}
                    group={{
                      title: t.name,
                      description:
                        'Bundled source text. Source headings exclude headings supplied by the reader from another translation.',
                      metrics: t.metrics,
                    }}
                  />
                ))}
              </div>
            </details>
          </>
        )}
        <footer className="dashboard-footer">
          <div>
            <h2>Your data, your copy.</h2>
            <p>Export every metric and breakdown, including sections you haven’t opened.</p>
          </div>
          <div className="dashboard-export">
            <button
              className="btn btn--secondary"
              disabled={!ready || !!study.error || !!activity.error}
              onClick={() => exportReport(true)}
            >
              <Download size={14} />
              CSV report
            </button>
            <button
              className="btn btn--secondary"
              disabled={!ready || !!study.error || !!activity.error}
              onClick={() => exportReport(false)}
            >
              JSON report
            </button>
          </div>
        </footer>
        <details className="dashboard-method">
          <summary>How these metrics are measured</summary>
          <div>
            <p>
              Personal data and activity stay in this browser. Nothing here is sent to an analytics
              service. Clearing browser data removes them. A metrics report is not a restorable
              notebook backup; use Notebook → Backup to preserve your notes.
            </p>
            <p>
              Notebook totals describe what is saved now, including imports. Activity counts begin{' '}
              {activity.ready
                ? new Date(activity.data.startedAt).toLocaleString()
                : 'when local storage opens'}
              ; earlier activity is not reconstructed. Imports count as one merge, not newly written
              notes. Deleted items leave the notebook totals but their recorded actions remain in
              activity.
            </p>
            <p>
              Active time counts only the visible, focused app tab and pauses after 60 seconds
              without keyboard, touch, click, or scroll input. It estimates engagement, not
              comprehension. It is sampled every 10 seconds; closing the browser abruptly can lose
              the final sample. A browser-wide session starts after 30 minutes without recorded
              activity. Sessions may cross day boundaries. The dashboard itself counts as tool use.
            </p>
            <p>
              Local searches are counted after 800 milliseconds without typing; repeated result
              updates do not create searches. Tool search counts combine local searches and search
              result views. Date ranges include today and apply only to recorded activity. Saved
              progress and library inventory are current totals; distinct discoveries and streaks
              span all recorded time. Daily buckets use local dates at capture. Page views include
              reloads and successful navigation; search result views include returning to a search
              or changing its filters. No search terms, note text, or raw browsing URLs are retained
              in activity.
            </p>
            <p>
              Completed chapters require every verse marked in at least one translation. Overall
              verse coverage combines unique KJV verse positions; translation rows use their own
              verse inventory. Marking verses does not prove that they were read. Library counts
              measure available content, not personal accomplishment.
            </p>
          </div>
        </details>
      </div>
    </Page>
  )
}
Dashboard.layout = [AppLayout]
