import { useState, type CSSProperties } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { ArrowRight, ChevronRight, Map as MapIcon, Route } from 'lucide-react'
import { useStudy } from '~/hooks/use_study'
import { useAvailableBundles } from './offline_download'
import { useReaderState } from '~/hooks/use_reader_workspace'
import { bookCatalog } from '../../shared/bible_catalog.js'
import {
  readingDuration,
  passageLabel,
  passageUrl,
  type ReadingVisit,
  type Translation,
} from '../../shared/reader_study.js'
import { chronological, planUrl, readingEras } from '../../shared/reading_plan.js'
import type { TranslationCoverage } from '../../shared/dashboard.js'
import ReadingLists from './reading_list'

type Step = { book: string; chapter: number }
const keyOf = (step: Step) => step.book + ':' + step.chapter
const books = bookCatalog.map((b) => ({
  title: b.name,
  chapters: Array.from({ length: b.chapters }, (_, i) => ({ book: b.id, chapter: i + 1 })),
}))

function byBook(steps: Step[]) {
  const runs: Step[][] = []
  for (const step of steps) {
    const last = runs.at(-1)?.at(-1)
    if (last && last.book === step.book && last.chapter === step.chapter - 1)
      runs.at(-1)!.push(step)
    else runs.push([step])
  }
  return runs
}

function chapterCoverage(history: ReadingVisit[], edition: TranslationCoverage) {
  const marks = new Map(
    history
      .filter((h) => h.translation === edition.code)
      .map((h) => [keyOf(h), new Set(h.completed)])
  )
  return new Map(
    chronological.map((step) => {
      const key = keyOf(step)
      const marked = marks.get(key)
      const total = edition.counts[step.book]?.[step.chapter - 1] ?? 0
      const exceptions = edition.exceptions[key]
      let read = 0
      if (marked)
        for (const n of marked) if (exceptions ? exceptions.includes(n) : n <= total) read++
      const status = !read ? 'unread' : read === total ? 'complete' : 'partial'
      return [key, { status, read, total }]
    })
  )
}

export default function ReadingMap({
  editions,
  initialPlan,
}: {
  editions: TranslationCoverage[]
  initialPlan: boolean
}) {
  const { data, lastVisit } = useStudy()
  const bundles = useAvailableBundles()
  const [code, setCode] = useReaderState<Translation>(
    'map-translation',
    lastVisit?.translation ?? 'kjv'
  )
  const available = editions.filter((t) => bundles.includes(t.code))
  const edition = available.find((t) => t.code === code) ?? available[0] ?? editions[0]
  const [plan, setPlan] = useState(initialPlan)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const progress = chapterCoverage(data.history, edition)
  const done = (step: Step) => progress.get(keyOf(step))?.status === 'complete'
  const completed = chronological.filter(done).length
  const next = chronological.find((step) => !done(step))
  const groups = plan
    ? readingEras
    : books.filter((b) => b.title.toLowerCase().includes(query.trim().toLowerCase()))
  const visible = groups.filter(
    (group) =>
      plan ||
      filter === 'all' ||
      group.chapters.some((step) => progress.get(keyOf(step))?.status === filter)
  )
  function row(steps: Step[]) {
    const first = steps[0]
    const words = edition.bookWords?.[first.book]
    return (
      <div className="coverage-row" key={keyOf(first)}>
        <div>
          {bookCatalog.find((b) => b.id === first.book)?.name}
          <small>
            {steps.filter(done).length} / {steps.length}
            {!plan && !!words && (
              <span title="Estimated time for the whole book">
                {' '}
                · {readingDuration(words, data.preferences.readingPace)}
              </span>
            )}
          </small>
        </div>
        <div className="coverage-cells">
          {steps.map((step) => {
            const key = keyOf(step)
            const { read, total, status } = progress.get(key)!
            if (!plan && filter !== 'all' && status !== filter) return null
            const title =
              passageLabel(step.book, step.chapter) + ' · ' + read + ' of ' + total + ' verses read'
            return (
              <a
                key={key}
                title={title}
                aria-label={title}
                data-state={status}
                style={
                  status === 'partial'
                    ? ({
                        '--read': Math.max(10, Math.min(90, (100 * read) / total)) + '%',
                      } as CSSProperties)
                    : undefined
                }
                href={
                  plan
                    ? planUrl(step, edition.code)
                    : passageUrl(step.book, step.chapter, edition.code)
                }
              >
                {step.chapter}
              </a>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="reading-summary">
        <section className="dashboard-panel">
          <div className="reading-switch" role="group" aria-label="Reading order">
            <button aria-pressed={!plan} onClick={() => setPlan(false)}>
              <MapIcon size={15} />
              Bible coverage
            </button>
            <button aria-pressed={plan} onClick={() => setPlan(true)}>
              <Route size={15} />
              Chronological Bible
            </button>
          </div>
          <div className="reading-line coverage-heading">
            <h2>{plan ? 'Chronological Bible' : 'Bible coverage'}</h2>
            <select
              value={edition.code}
              aria-label="Coverage translation"
              onChange={(e) => setCode(e.target.value as Translation)}
            >
              {available.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.code.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <p>
            {plan
              ? 'Read the whole Bible in approximate narrative order. Some dates are uncertain. Related accounts and poetry are grouped together.'
              : 'Choose a chapter below to read it. Progress follows the verses marked in this translation.'}
          </p>
          <div className="reading-line coverage-count">
            <strong>
              {completed.toLocaleString()} of {chronological.length.toLocaleString()} chapters
              complete
            </strong>
            <span>{((100 * completed) / chronological.length).toFixed(1)}%</span>
          </div>
          <progress value={completed} max={chronological.length} aria-label="Bible coverage" />
          {plan &&
            (next ? (
              <Link className="btn btn--primary" href={planUrl(next, edition.code)}>
                {completed ? 'Continue' : 'Start'} · {passageLabel(next.book, next.chapter)}{' '}
                <ArrowRight size={15} />
              </Link>
            ) : (
              <p>All chapters complete. Revisit any chapter below.</p>
            ))}
        </section>
        <section className="dashboard-panel">
          <ReadingLists />
        </section>
      </div>
      <section
        className="dashboard-panel coverage-map"
        aria-label={plan ? 'Reading plan by era' : 'Chapter coverage map'}
      >
        <div className="reading-line">
          <h2>{plan ? 'Read by era' : 'Chapter map'}</h2>
          <div className="coverage-legend">
            <span data-state="unread">Unread</span>
            <span data-state="partial">Partial</span>
            <span data-state="complete">Complete</span>
          </div>
        </div>
        {!plan && (
          <div className="reading-line coverage-filter">
            <input
              aria-label="Filter chapter map by book"
              type="search"
              placeholder="Search books"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              aria-label="Chapter status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All chapters</option>
              <option value="unread">Unread</option>
              <option value="partial">Partial</option>
              <option value="complete">Complete</option>
            </select>
          </div>
        )}
        {!visible.length && <p>No chapters match these filters.</p>}
        {visible.map((group) =>
          plan ? (
            <details key={group.title} open={group.title === next?.era}>
              <summary>
                <ChevronRight size={16} />
                {group.title}
                <small>
                  {group.chapters.filter(done).length} / {group.chapters.length}
                </small>
              </summary>
              {byBook(group.chapters).map(row)}
            </details>
          ) : (
            row(group.chapters)
          )
        )}
      </section>
    </>
  )
}
