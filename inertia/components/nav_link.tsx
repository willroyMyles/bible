import { timelineHref } from '~/lib/timeline'
import { urlFor } from '~/client'
import { usePage } from '@inertiajs/react'
import { type LucideIcon } from 'lucide-react'
import { type ReactNode } from 'react'
import { Link } from '@adonisjs/inertia/react'

export type NavRoute = Parameters<typeof urlFor>[0]

export type NavItem = {
  label: string
  route: NavRoute
  icon?: LucideIcon
}

/**
 * A link that marks itself with `aria-current="page"` when the current URL
 * matches its route. By default nested URLs count as a match, so a
 * "Settings" link stays active on "/settings/security". Pass `exact` to
 * only match the route itself.
 */
export default function NavLink({
  route,
  destination,
  exact = false,
  origin,
  className,
  title,
  children,
}: {
  route: NavRoute
  destination?: string
  exact?: boolean
  origin?: string
  className?: string
  title?: string
  children: ReactNode
}) {
  const { url } = usePage()
  const href = route === 'timeline.index' ? timelineHref(url) : urlFor(route)
  const path = url.split('?')[0]
  const isActive = exact
    ? path === href
    : path === urlFor(route) || path.startsWith(urlFor(route) + '/')

  return (
    <Link
      href={destination ?? (origin ? href + '?from=' + encodeURIComponent(origin) : href)}
      preserveState={route === 'timeline.index' && href !== '/timeline'}
      title={title}
      className={className}
      aria-current={isActive ? 'page' : undefined}
    >
      {children}
    </Link>
  )
}
