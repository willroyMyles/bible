import { Link } from '@adonisjs/inertia/react'

export default function TimelineModes({
  events = '/atlas?view=timeline',
  lifespans = '/timeline',
  showEvents = false,
}: {
  events?: string
  lifespans?: string
  showEvents?: boolean
}) {
  return (
    <nav className="atlas-tabs" aria-label="Timeline views">
      <Link href={events} aria-current={showEvents ? 'page' : undefined}>
        Events
      </Link>
      <Link href={lifespans} aria-current={!showEvents ? 'page' : undefined}>
        Lifespans &amp; reigns
      </Link>
    </nav>
  )
}
