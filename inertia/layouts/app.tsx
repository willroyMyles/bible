import { captureReadingPosition } from '~/lib/reading_position'
import OfflineDownload, { OfflineProvider } from '~/components/offline_download'
import { useOffline } from '~/hooks/use_offline'
import { readingOrigin, useReadingOrigin } from '~/hooks/use_reading_origin'
import { Link } from '@adonisjs/inertia/react'
import { useStudy } from '~/hooks/use_study'
import { useActivityTracker } from '~/hooks/use_activity'
import {
  type ReactNode,
  useCallback,
  useEffect,
  useSyncExternalStore,
  useRef,
  useState,
} from 'react'
import { usePage, router } from '@inertiajs/react'
import {
  Maximize2,
  Minimize2,
  BookOpen,
  House,
  Library,
  Users,
  GitBranch,
  Map,
  ChartGantt,
  Network,
  NotebookPen,
  ListChecks,
  Heart,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  LogIn,
  LogOut,
} from 'lucide-react'
import GlobalSearch from '~/components/global_search'
import GlobalNotebook from '~/components/global_notebook'
import '~/css/workspace.css'
import FlashToasts from '~/components/flash_toasts'
import ThemeToggle from '~/components/theme_toggle'
import ReaderSettingsButton from '~/components/reader_settings_button'
import NavLink from '~/components/nav_link'
import { navigation } from '../../shared/global_search.js'
const icons = {
  'dashboard': House,
  'bible.index': BookOpen,
  'studyPlans.index': ListChecks,
  'devotionals.index': Heart,
  'studyNotes.index': NotebookPen,
  'concordance.index': Library,
  'crossReferences.index': GitBranch,
  'reference.index': Library,
  'atlas.index': Map,
  'timeline.index': ChartGantt,
  'familyTree.index': Network,
  'names.index': Users,
}

const isCompact = () => window.matchMedia('(max-width: 1000px)').matches
function subscribeWidth(notify: () => void) {
  const media = window.matchMedia('(max-width: 1000px)')
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}
export default function AppLayout({ children }: { children: ReactNode }) {
  useActivityTracker()
  const offline = useOffline()
  const {
    component,
    props: { account },
  } = usePage()
  const { data } = useStudy()
  const origin = useReadingOrigin() ?? (component === 'bible' ? data.history[0] : null)
  const [desktopCollapsed, setCollapsed] = useState(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('bible-nav-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const compact = useSyncExternalStore(subscribeWidth, isCompact, () => false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [focusMode, changeFocusMode] = useState(false)
  const setFocusMode = useCallback(
    (next: boolean) => {
      if (next === focusMode) return
      const restore = captureReadingPosition(document.querySelector('.study-reading'))
      changeFocusMode(next)
      if (restore) requestAnimationFrame(restore)
    },
    [focusMode]
  )
  const focused = component === 'bible' && focusMode
  const navButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const clear = () => {
      setMenuOpen(false)
      setFocusMode(false)
    }
    const stop = router.on('navigate', ({ detail }) => {
      setMenuOpen(false)
      if (detail.page.component !== 'bible') setFocusMode(false)
    })
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open]')
      ) {
        if (menuOpen) navButton.current?.focus()
        clear()
      }
    }
    window.addEventListener('keydown', escape)
    return () => {
      stop()
      window.removeEventListener('keydown', escape)
    }
  }, [menuOpen, setFocusMode])
  const collapsed = focused || (compact ? !menuOpen : desktopCollapsed)
  const [notebookOpen, setNotebookOpen] = useState(false)
  const [notebookId, setNotebookId] = useState('')
  const notebookButton = useRef<HTMLButtonElement>(null)
  const toggleNavigation = () => {
    setFocusMode(false)
    if (compact) {
      setMenuOpen(!menuOpen)
      return
    }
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
    <OfflineProvider>
      <header className="header header--bar">
        {component === 'bible' && (
          <a
            className="skip-link"
            href="#chapter-title"
            onClick={(event) => {
              event.preventDefault()
              setMenuOpen(false)
              setNotebookOpen(false)
              const heading = document.getElementById('chapter-title')
              heading?.focus({ preventScroll: true })
              heading?.scrollIntoView({ block: 'center' })
            }}
          >
            Skip to Scripture
          </a>
        )}
        <div className="header__inner">
          <div className="header__brand">
            <button
              className="app-icon-button"
              ref={navButton}
              onClick={toggleNavigation}
              aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
              aria-expanded={!collapsed}
              aria-controls="main-navigation"
              title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            >
              {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
            </button>
            {offline && (
              <button
                className="offline-status"
                title="Retry connection"
                disabled={!navigator.onLine}
                onClick={() => window.location.reload()}
              >
                Offline · Retry
              </button>
            )}
          </div>
          <GlobalSearch
            onNotebook={(id) => {
              setMenuOpen(false)
              setFocusMode(false)
              setNotebookId(id)
              setNotebookOpen(true)
            }}
          />
          <div className="header__right">
            {component === 'bible' && (
              <button
                className="app-icon-button focus-reader"
                aria-label="Focus reading"
                title={focused ? 'Exit focus mode' : 'Focus reading'}
                aria-pressed={focused}
                onClick={() => {
                  setFocusMode(!focused)
                  setMenuOpen(false)
                  setNotebookOpen(false)
                }}
              >
                {focused ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
            )}
            {component === 'bible' && <ReaderSettingsButton />}
            <button
              ref={notebookButton}
              className="app-icon-button notebook-toggle"
              onClick={() => {
                setMenuOpen(false)
                setFocusMode(false)
                if (notebookOpen) closeNotebook()
                else setNotebookOpen(true)
              }}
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
        data-focused={focused}
        data-nav-collapsed={collapsed}
        data-notebook-open={notebookOpen}
      >
        {compact && (
          <button
            className="nav-scrim"
            inert={!menuOpen}
            aria-label="Dismiss menu"
            onClick={() => {
              setMenuOpen(false)
              navButton.current?.focus()
            }}
          />
        )}
        <nav
          id="main-navigation"
          className="app-sidebar"
          inert={compact && collapsed}
          aria-label="Main navigation"
          onClick={(e) => {
            if ((e.target as Element).closest('a')) setMenuOpen(false)
          }}
        >
          {navigation.map(({ group, items }) => (
            <div className="app-sidebar__group" key={group}>
              <span className="tag app-sidebar__label">{group}</span>
              <div className="app-sidebar__links">
                {items.map(({ title, route }) => {
                  if (
                    offline &&
                    ![
                      'dashboard',
                      'bible.index',
                      'studyNotes.index',
                      'reference.index',
                      'crossReferences.index',
                      'familyTree.index',
                    ].includes(route)
                  )
                    return null
                  const Icon = icons[route]
                  return (
                    <NavLink
                      key={route}
                      route={route}
                      origin={
                        origin && (route === 'reference.index' || route === 'crossReferences.index')
                          ? readingOrigin(origin)
                          : undefined
                      }
                      title={title}
                      className="sidebar-layout__item"
                    >
                      <Icon size={15} />
                      <span className="app-sidebar__text">{title}</span>
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
          <div className="app-sidebar__footer">
            <OfflineDownload compact />
            {!offline &&
              (account ? (
                <>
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
              ))}
            {!offline && (
              <NavLink route="settings.index" title="Settings" className="sidebar-layout__item">
                <Settings size={14} />
                <span className="app-sidebar__text">Settings</span>
              </NavLink>
            )}
          </div>
        </nav>

        <div
          className="app-main"
          onClickCapture={(event) => {
            const control = (event.target as Element).closest('button,a')
            if (focused && control && !control.closest('.bible-reading__pagination'))
              setFocusMode(false)
          }}
        >
          {children}
        </div>
        <GlobalNotebook
          open={notebookOpen}
          selectedId={notebookId}
          onSelect={setNotebookId}
          onClose={closeNotebook}
        />
      </div>
      <FlashToasts />
    </OfflineProvider>
  )
}
