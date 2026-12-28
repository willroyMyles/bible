import type { ThreadFilters } from '../../shared/reader_threads.js'
import { router, usePage } from '@inertiajs/react'
import { passageLabel } from '../../shared/reader_study.js'
import { useReadingOrigin, useOriginParams } from '~/hooks/use_reading_origin'
import { Link } from '@adonisjs/inertia/react'
import { GitBranch, ChartNoAxesCombined } from 'lucide-react'

export default function ReferenceTabs({
  filters,
  view,
  query,
  selectedBook,
  selectedChapter,
}: {
  filters?: ThreadFilters
  view: 'cross' | 'graph'
  query: string
  selectedBook?: string
  selectedChapter?: number | null
}) {
  const origin = useOriginParams()
  const reading = useReadingOrigin()
  const params = new URL(usePage().url, 'https://bible.local').searchParams
  function change(name: string, value: string) {
    params.set(name, value)
    params.delete('page')
    router.get('/cross-references?' + params, {}, { preserveScroll: true })
  }
  return (
    <>
      <nav className="reference-tabs" aria-label="Reference views">
        {(
          [
            ['cross', 'List', GitBranch],
            ['graph', 'Graph', ChartNoAxesCombined],
          ] as const
        ).map(([value, label, Icon]) => (
          <Link
            key={value}
            href={`/cross-references?${new URLSearchParams({ ...origin, ...filters, ...(params.has('testament') ? { testament: params.get('testament')! } : {}), view: value, ...(query ? { verse: query } : selectedBook ? { book: selectedBook, ...(selectedChapter ? { chapter: String(selectedChapter) } : {}) } : {}) })}`}
            aria-current={view === value ? 'page' : undefined}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
      <div className="study-actions reference-options">
        <label>
          Direction{' '}
          <select value={filters?.direction} onChange={(e) => change('direction', e.target.value)}>
            <option value="outgoing">Outgoing</option>
            <option value="incoming">Incoming</option>
            <option value="both">Both directions</option>
          </select>
        </label>
        <label>
          Community votes{' '}
          <select value={filters?.votes} onChange={(e) => change('votes', e.target.value)}>
            <option value="supported">4 or more votes</option>
            <option value="all">All connections</option>
          </select>
        </label>
        {reading && (
          <button
            className="il"
            onClick={() =>
              change('verse', passageLabel(reading.book, reading.chapter, reading.verse))
            }
          >
            Use {passageLabel(reading.book, reading.chapter, reading.verse)}
          </button>
        )}
      </div>
    </>
  )
}
