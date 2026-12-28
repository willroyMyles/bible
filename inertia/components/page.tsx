import { threadDirection } from '../../shared/reader_threads.js'
import { useReadingOrigin } from '~/hooks/use_reading_origin'
import { type ReactNode } from 'react'
import { Head, usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { useStudy } from '~/hooks/use_study'
import { passageUrl, passageLabel } from '../../shared/reader_study.js'

function ReturnToReading() {
  const { lastVisit } = useStudy()
  const origin = useReadingOrigin()
  const last = origin ?? lastVisit
  const { component, url } = usePage()
  if (!last) return null
  const target = new URL(
    passageUrl(last.book, last.chapter, last.translation, last.verse, last.endVerse),
    'https://bible.local'
  )
  const direction = new URL(url, 'https://bible.local').searchParams.get('direction')
  if (origin && component === 'reference_graph' && direction) {
    target.searchParams.set('threads', threadDirection(direction))
    target.searchParams.set('threadVerse', String(origin.verse))
  }
  return (
    <Link className="il back-to-reading" href={target.pathname + target.search + target.hash}>
      Return to {passageLabel(last.book, last.chapter, last.verse, last.endVerse)} ·{' '}
      {last.translation.toUpperCase()}
    </Link>
  )
}

/**
 * The frame for an app page: sets the document title and renders the page
 * heading, an optional description and optional actions (buttons, links)
 * aligned to the right. Pass `hideTitle` to only set the document title.
 */
export default function Page({
  title,
  hideTitle = false,
  description,
  actions,
  children,
}: {
  title: string
  hideTitle?: boolean
  description?: ReactNode
  actions?: ReactNode
  children?: ReactNode
}) {
  const { component, props } = usePage()
  const showReturn =
    [
      'reference',
      'cross_references',
      'reference_graph',
      'family_tree',
      'name_entry',
      'concordance',
    ].includes(component) && !(component === 'concordance' && 'passage' in props && props.passage)
  // Detail headings and status messages identify content the sidebar doesn't name.
  const section = !['name_entry', 'atlas_entry', 'bible', 'offline', 'downloads'].includes(
    component
  )
  const hasHeader = !hideTitle || description || actions

  return (
    <div className="page">
      <Head title={title} />
      {hasHeader && (
        <header className="page__header" data-section={section || undefined}>
          <div>
            {!hideTitle && <h1 className="page__title">{title}</h1>}
            {description && <p className="page__description">{description}</p>}
            {showReturn && <ReturnToReading />}
          </div>
          {actions && <div className="page__actions">{actions}</div>}
        </header>
      )}
      {children}
    </div>
  )
}
