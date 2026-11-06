import Logo from '~/components/logo'
import { type ReactNode } from 'react'
import { BookOpen, House, Library, Users, GitBranch } from 'lucide-react'
import FlashToasts from '~/components/flash_toasts'
import ThemeToggle from '~/components/theme_toggle'
import NavLink, { type NavItem } from '~/components/nav_link'

/**
 * Top-level app navigation. Add an entry here for every new area of your
 * app, and it shows up in the navigation bar with its active state handled.
 */
const nav: NavItem[] = [
  { label: 'Dashboard', route: 'dashboard', icon: House },
  { label: 'Bible', route: 'bible.index', icon: BookOpen },
  { label: 'Topics', route: 'reference.index', icon: Library },
  { label: 'Cross References', route: 'crossReferences.index', icon: GitBranch },
  { label: 'Names', route: 'names.index', icon: Users },
]

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="header header--bar">
        <div className="header__inner">
          <Logo size={28} />
          <div className="header__right">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="app-workspace">
        <nav className="app-sidebar" aria-label="Main navigation">
          <span className="tag app-sidebar__label">Bible library</span>
          <div className="app-sidebar__links">
            {nav.map(({ label, route, icon: Icon }) => (
              <NavLink key={label} route={route} className="sidebar-layout__item">
                {Icon && <Icon size={14} />}
                {label}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="app-main">{children}</div>
      </div>
      <FlashToasts />
    </>
  )
}
