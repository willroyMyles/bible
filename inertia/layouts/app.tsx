import { Link } from '@adonisjs/inertia/react'
import { useActivityTracker } from '~/hooks/use_activity'
import Logo from '~/components/logo'
import { type ReactNode, useRef, useState } from 'react'
import { usePage, router } from '@inertiajs/react'
import {
  BookOpen,
  House,
  Library,
  Users,
  GitBranch,
  Map,
  Network,
  NotebookPen,
  ListChecks,
  Heart,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  CircleUserRound,
  LogIn,
  LogOut,
} from 'lucide-react'
import GlobalSearch from '~/components/global_search'
import GlobalNotebook from '~/components/global_notebook'
import '~/css/workspace.css'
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
  { label: 'Study Plan', route: 'studyPlans.index', icon: ListChecks },
  { label: 'Study notes', route: 'studyNotes.index', icon: NotebookPen },
  { label: 'Topics', route: 'reference.index', icon: Library },
  { label: 'Cross References', route: 'crossReferences.index', icon: GitBranch },
  { label: 'Study atlas', route: 'atlas.index', icon: Map },
  { label: 'Family tree', route: 'familyTree.index', icon: Network },
  { label: 'Names', route: 'names.index', icon: Users },
  { label: 'Devotionals', route: 'devotionals.index', icon: Heart },
]

export default function AppLayout({ children }: { children: ReactNode }) {
  useActivityTracker()
  const {
    component,
    props: { account },
  } = usePage()
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('bible-nav-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [notebookOpen, setNotebookOpen] = useState(false)
  const [notebookId, setNotebookId] = useState('')
  const notebookButton = useRef<HTMLButtonElement>(null)
  const toggleNavigation = () => {
    setCollapsed((value) => {
      try {
        localStorage.setItem('bible-nav-collapsed', String(!value))
      } catch {}
      return !value
    })
  }
  const closeNotebook = () => {
    setNotebookOpen(false)
    notebookButton.current?.focus()
  }

  return (
    <>
      <header className="header header--bar">
        <div className="header__inner">
          <div className="header__brand">
            <button
              className="app-icon-button"
              onClick={toggleNavigation}
              aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
              aria-expanded={!collapsed}
              aria-controls="main-navigation"
              title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            >
              {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
            </button>
            <Logo size={25} />
          </div>
          <GlobalSearch
            onNotebook={(id) => {
              setNotebookId(id)
              setNotebookOpen(true)
            }}
          />
          <div className="header__right">
            {component === 'bible' && <ReaderSettingsButton />}
            <button
              ref={notebookButton}
              className="app-icon-button notebook-toggle"
              onClick={() => (notebookOpen ? closeNotebook() : setNotebookOpen(true))}
              aria-label="Global notebook"
              aria-expanded={notebookOpen}
              aria-controls="global-notebook"
              title="Global notebook"
            >
              <NotebookPen size={19} />
              <span>Notebook</span>
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div
        className="app-workspace"
        data-nav-collapsed={collapsed}
        data-notebook-open={notebookOpen}
      >
        <nav id="main-navigation" className="app-sidebar" aria-label="Main navigation">
          <span className="tag app-sidebar__label">Bible library</span>
          <div className="app-sidebar__links">
            {nav.map(({ label, route, icon: Icon }) => (
              <NavLink key={label} route={route} title={label} className="sidebar-layout__item">
                {Icon && <Icon size={14} />}
                <span className="app-sidebar__text">{label}</span>
              </NavLink>
            ))}
          </div>
          <div className="app-sidebar__footer">
            {account ? (
              <>
                <NavLink
                  route="settings.account"
                  title={account.name || account.email}
                  className="sidebar-layout__item"
                >
                  <CircleUserRound size={14} />
                  <span className="app-sidebar__text">Account</span>
                </NavLink>
                <button
                  className="sidebar-layout__item"
                  title="Sign out"
                  onClick={() => router.post('/logout')}
                >
                  <LogOut size={14} />
                  <span className="app-sidebar__text">Sign out</span>
                </button>
              </>
            ) : (
              <Link href="/login" className="sidebar-layout__item" title="Sign in">
                <LogIn size={14} />
                <span className="app-sidebar__text">Sign in</span>
              </Link>
            )}
            <NavLink route="settings.index" title="Settings" className="sidebar-layout__item">
              <Settings size={14} />
              <span className="app-sidebar__text">Settings</span>
            </NavLink>
          </div>
        </nav>

        <div className="app-main">{children}</div>
        <GlobalNotebook
          open={notebookOpen}
          selectedId={notebookId}
          onSelect={setNotebookId}
          onClose={closeNotebook}
        />
      </div>
      <FlashToasts />
    </>
  )
}
