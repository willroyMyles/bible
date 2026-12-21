import type { ThreadFilters } from '../../shared/reader_threads.js'
import { useOriginParams } from '~/hooks/use_reading_origin'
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
  return (
    <nav className="reference-tabs" aria-label="Reference views">
      {(
        [
          ['cross', 'Cross', GitBranch],
          ['graph', 'Graph', ChartNoAxesCombined],
        ] as const
      ).map(([value, label, Icon]) => (
        <Link
          key={value}
          href={`/cross-references?${new URLSearchParams({ ...origin, ...(value === 'graph' && filters), view: value, ...(query ? { verse: query } : selectedBook ? { book: selectedBook, ...(selectedChapter ? { chapter: String(selectedChapter) } : {}) } : {}) })}`}
          aria-current={view === value ? 'page' : undefined}
        >
          <Icon size={16} aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  )
}
