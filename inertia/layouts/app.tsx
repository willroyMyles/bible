import { useActivityTracker } from '~/hooks/use_activity'
import Logo from '~/components/logo'
import { type ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { BookOpen, House, Library, Users, GitBranch, Map, Network, NotebookPen } from 'lucide-react'
import FlashToasts from '~/components/flash_toasts'
import ThemeToggle from '~/components/theme_toggle'
import ReaderSettingsButton from '~/components/reader_settings_button'
import NavLink, { type NavItem } from '~/components/nav_link'

/**
 * Top-level app navigation. Add an entry here for every new area of your
 * app, and it shows up in the navigation bar with its active state handled.
 */
const nav: NavItem[] = [
  { label: 'Dashboard', route: 'dashboard', icon: House },
  { label: 'Bible', route: 'bible.index', icon: BookOpen },
  { label: 'Concordance', route: 'concordance.index', icon: Library },
  { label: 'Study notes', route: 'studyNotes.index', icon: NotebookPen },
  { label: 'Topics', route: 'reference.index', icon: Library },
  { label: 'Cross References', route: 'crossReferences.index', icon: GitBranch },
  { label: 'Study atlas', route: 'atlas.index', icon: Map },
  { label: 'Family tree', route: 'familyTree.index', icon: Network },
  { label: 'Names', route: 'names.index', icon: Users },
]

export default function AppLayout({ children }: { children: ReactNode }) {
  useActivityTracker()
  const { component } = usePage()
  return (
    <>
      <header className="header header--bar">
        <div className="header__inner">
          <Logo size={28} />
          <div className="header__right">
            {component === 'bible' && <ReaderSettingsButton />}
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
