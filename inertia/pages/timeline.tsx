import { useCallback, useMemo, useState, type ReactNode, type SetStateAction } from 'react'
import { Link } from '@adonisjs/inertia/react'
import {
  BookOpen,
  ChartGantt,
  ChevronRight,
  Church,
  Crown,
  Info,
  Landmark,
  List,
  Minus,
  Mountain,
  Plus,
  RotateCcw,
  Search,
  Sunrise,
  Tent,
  X,
  ExternalLink,
} from 'lucide-react'
import Page from '~/components/page'
import ReferenceModal, { referenceHref } from '~/components/reference_modal'
import ChronologyChart from '~/components/chronology_chart'
import { colorFor } from '~/lib/chronology_layout'
import AppLayout from '~/layouts/app'
import { useModal } from '~/hooks/use_modal'
import { useLocalSearchActivity } from '~/hooks/use_activity'
import {
  chronology,
  dateRange,
  eras,
  extent,
  overlaps,
  visibleEra,
  windowAt,
  type Period,
  type TimelineEntry,
} from '../../shared/chronology.js'
import { matchesSearch } from '../../shared/global_search.js'
import '~/css/timeline.css'

const icons = [Sunrise, Tent, Mountain, Crown, Landmark, Church]

function Dialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const { dialog, close } = useModal(onClose)
  return (
    <dialog
      ref={dialog}
      className="ct-dialog"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <article>
        <button className="ct-close" type="button" aria-label="Close" onClick={close}>
          <X size={19} />
        </button>
        <h2>{title}</h2>
        {children}
      </article>
    </dialog>
  )
}

function About({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="About the dates" onClose={onClose}>
      <p>
        This selection draws on the{' '}
        <a
          href="https://www.blueletterbible.org/study/parallel/timeline/index.cfm"
          target="_blank"
          rel="noreferrer"
        >
          1885 Parallel Bible chart at Blue Letter Bible <ExternalLink size={13} />
        </a>
        . Its traditional starting point of 4004 BC is one interpretation of the Genesis
        genealogies.
      </p>
      <p>
        Dates are approximate and often disputed. Scripture links give context for each person or
        event. The calendar years are editorial estimates.
      </p>
      <p>
        Early dates follow{' '}
        <a
          href="https://www.holybibleinstitute.com/files/BibleHistoryOldTestament-Edersheim.pdf"
          target="_blank"
          rel="noreferrer"
        >
          Ussher’s chronology
        </a>
        . Later periods use selected{' '}
        <a
          href="https://www.esv.org/resources/esv-global-study-bible/chart-11-03a/"
          target="_blank"
          rel="noreferrer"
        >
          royal dates
        </a>{' '}
        and{' '}
        <a
          href="https://www.thehistoricfaith.com/early-church-timeline"
          target="_blank"
          rel="noreferrer"
        >
          church history dates
        </a>
        . Some reigns overlap because rulers shared power.
      </p>
      <p>
        Bars show a life, a reign or a period of activity. Diamonds mark events. The scale moves
        directly from 1 BC to AD 1. Eras overlap to show contemporaries.
      </p>
      <Link href="/atlas?view=timeline">
        Compare other chronologies in Study atlas <ChevronRight size={14} />
      </Link>
    </Dialog>
  )
}

function Detail({
  entry,
  onClose,
  onFocus,
}: {
  entry: TimelineEntry
  onClose: () => void
  onFocus: () => void
}) {
  const [preview, setPreview] = useState(false)
  const { passage } = entry
  const others = chronology.filter(
    (item) => item !== entry && item.kind !== 'Event' && overlaps(item, entry)
  )
  return (
    <>
      <Dialog title={entry.name} onClose={onClose}>
        <div className="ct-detail-date">
          {entry.kind} · {dateRange(entry)}
        </div>
        <p>{entry.note}</p>
        {passage && (
          <a
            href={referenceHref(passage)}
            aria-haspopup="dialog"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
              e.preventDefault()
              setPreview(true)
            }}
          >
            <BookOpen size={16} />
            {passage}
          </a>
        )}
        {!!others.length && (
          <p className="ct-contemporaries">
            <strong>At the same time</strong>
            {others.map((item) => item.name).join(', ')}
          </p>
        )}
        <button className="btn btn--primary" type="button" onClick={onFocus}>
          <ChartGantt size={16} />
          Focus on timeline
        </button>
      </Dialog>
      {preview && passage && (
        <ReferenceModal reference={passage} onClose={() => setPreview(false)} />
      )}
    </>
  )
}

export default function Timeline() {
  const [range, setRange] = useState<Period>(eras[0])
  const [mode, setMode] = useState<'chart' | 'list'>('chart')
  const [focused, setFocused] = useState<TimelineEntry | null>(null)
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<TimelineEntry | 'about' | null>(null)
  const search = query.trim()
  const entries = useMemo(
    () =>
      chronology.filter((entry) =>
        search
          ? matchesSearch(
              [entry.name, entry.passage, dateRange(entry), entry.kind].join(' '),
              search
            )
          : overlaps(entry, range)
      ),
    [range, search]
  )
  useLocalSearchActivity(query, entries.length)
  const length = range.end - range.start
  const list = mode === 'list' || !!search
  const activeEra = search ? null : visibleEra(range)
  const changeRange = useCallback((next: SetStateAction<Period>) => {
    setFocused(null)
    setRange(next)
  }, [])
  function zoom(factor: number) {
    changeRange(windowAt(range.start + (length * (1 - factor)) / 2, length * factor))
  }
  function jump(period: Period) {
    changeRange(period)
    setQuery('')
  }
  function focus(entry: TimelineEntry) {
    const duration = entry.end - entry.start
    const span = Math.max(100, duration * 1.5)
    jump(windowAt(entry.start + (duration - span) / 2, span))
    setFocused(entry)
    setSelection(null)
    setMode('chart')
  }
  return (
    <Page title="Chronological timeline" hideTitle>
      <div className="chronology">
        <header className="ct-banner">
          <div className="ct-eyebrow">Biblical history</div>
          <h1>Chronological Timeline</h1>
          <div className="ct-caption">
            <span>4004 BC — AD 400</span>
            <button type="button" onClick={() => setSelection('about')}>
              <Info size={14} />
              About the dates
            </button>
          </div>
        </header>
        <nav aria-label="Timeline eras" className="ct-eras">
          {eras.map((era, i) => {
            const Icon = icons[i]
            return (
              <button
                type="button"
                key={era.name}
                aria-pressed={activeEra === era}
                title={dateRange(era)}
                onClick={() => jump(era)}
              >
                <Icon size={18} strokeWidth={1.7} />
                {era.name}
              </button>
            )
          })}
        </nav>
        <section className="ct-panel" aria-label="Bible timeline">
          <div className="ct-tools">
            <div className="ct-search">
              <Search size={17} />
              <input
                type="search"
                placeholder="Search people or events"
                aria-label="Search timeline"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={100}
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>
                  <X size={16} />
                </button>
              )}
            </div>
            {search ? (
              <span role="status">
                {entries.length} {entries.length === 1 ? 'result' : 'results'} across all eras
              </span>
            ) : (
              <>
                {!list && (
                  <div className="ct-zoom">
                    <button
                      type="button"
                      aria-label="Zoom out"
                      title="Zoom out"
                      disabled={length >= extent.end - extent.start}
                      onClick={() => zoom(1.5)}
                    >
                      <Minus size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Zoom in"
                      title="Zoom in"
                      disabled={length <= 30}
                      onClick={() => zoom(1 / 1.5)}
                    >
                      <Plus size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Reset timeline"
                      title="Reset timeline"
                      onClick={() => jump(eras[0])}
                    >
                      <RotateCcw size={15} />
                    </button>
                  </div>
                )}
                <div className="ct-modes" role="group" aria-label="Timeline view">
                  <button type="button" aria-pressed={!list} onClick={() => setMode('chart')}>
                    <ChartGantt size={16} />
                    Timeline
                  </button>
                  <button type="button" aria-pressed={list} onClick={() => setMode('list')}>
                    <List size={16} />
                    List
                  </button>
                </div>
              </>
            )}
          </div>
          {list ? (
            <ol className="ct-list" key={search || dateRange(range)}>
              {entries.map((entry) => (
                <li key={entry.name}>
                  <button type="button" onClick={() => setSelection(entry)}>
                    <i style={{ background: colorFor(entry) }} />
                    <strong>{entry.name}</strong>
                    <span>{entry.kind}</span>
                    <span>{dateRange(entry)}</span>
                    <ChevronRight size={16} />
                  </button>
                </li>
              ))}
              {!entries.length && (
                <li className="ct-empty">
                  {search
                    ? 'No matches. Try a name, event or passage.'
                    : 'No entries in this interval. Select another era.'}
                </li>
              )}
            </ol>
          ) : (
            <ChronologyChart
              entries={entries}
              range={range}
              focused={focused}
              onChange={changeRange}
              onSelect={setSelection}
            />
          )}
        </section>
        <p className="ct-credit">
          Dates are approximate. Inspired by the{' '}
          <a
            href="https://www.blueletterbible.org/study/parallel/timeline/index.cfm"
            target="_blank"
            rel="noreferrer"
          >
            Parallel Bible chart at Blue Letter Bible <ExternalLink size={12} />
          </a>
        </p>
        {selection === 'about' ? (
          <About onClose={() => setSelection(null)} />
        ) : (
          selection && (
            <Detail
              entry={selection}
              onClose={() => setSelection(null)}
              onFocus={() => focus(selection)}
            />
          )
        )}
      </div>
    </Page>
  )
}
Timeline.layout = [AppLayout]
