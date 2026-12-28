import { CircleUserRound } from 'lucide-react'
import { currentVersion, ReaderSession, useUpdateToast } from '~/hooks/use_update_toast'
import { captureReadingPosition } from '~/lib/reading_position'
import OfflineDownload, { OfflineProvider } from '~/components/offline_download'
import { useOffline } from '~/hooks/use_offline'
import { readingOrigin, useReadingOrigin } from '~/hooks/use_reading_origin'
import { Link } from '@adonisjs/inertia/react'
import { useStudy } from '~/hooks/use_study'
import { useActivityTracker } from '~/hooks/use_activity'
import {
  createContext,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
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
  Link2,
  ListChecks,
  Heart,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  LogIn,
  LogOut,
  WifiOff,
} from 'lucide-react'
import GlobalSearch from '~/components/global_search'
import GlobalNotebook from '~/components/global_notebook'
import '~/css/workspace.css'
import FlashToasts from '~/components/flash_toasts'
import ThemeToggle from '~/components/theme_toggle'
import ReaderSettingsButton from '~/components/reader_settings_button'
import { resumeUrl } from '~/hooks/use_reader_workspace'
import NavLink from '~/components/nav_link'
import { navigation } from '../../shared/global_search.js'

const version = `v${currentVersion}`
const icons = {
  'dashboard': House,
  'bible.index': BookOpen,
  'studyPlans.index': ListChecks,
  'devotionals.index': Heart,
  'studyNotes.index': NotebookPen,
  'links.index': Link2,
  'concordance.index': Library,
  'crossReferences.index': GitBranch,
  'reference.index': Library,
  'atlas.index': Map,
  'timeline.index': ChartGantt,
  'familyTree.index': Network,
  'names.index': Users,
}

export const SinglePaneReader = createContext(false)

function useMaxWidth(width: number) {
  const media = useMemo(() => window.matchMedia(`(max-width: ${width}px)`), [width])
  return useSyncExternalStore(
    useCallback(
      (notify) => {
        media.addEventListener('change', notify)
        return () => media.removeEventListener('change', notify)
      },
      [media]
    ),
    () => media.matches,
    () => false
  )
}
export default function AppLayout({ children }: { children: ReactNode }) {
  useActivityTracker()
  const offline = useOffline()
  const { component } = usePage()
  const session = useUpdateToast()
  const { account } = session
  const { lastVisit } = useStudy()
  const origin = useReadingOrigin() ?? (component === 'bible' ? lastVisit : null)
  const [desktopCollapsed, setCollapsed] = useState(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('bible-nav-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const compact = useMaxWidth(1000)
  const [menuOpen, setMenuOpen] = useState(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)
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
  const singlePane = useMaxWidth(notebookOpen ? 1700 : 1200)
  const [notebookId, setNotebookId] = useState('')
  const notebookButton = useRef<HTMLButtonElement>(null)
  const toggleNavigation = () => {
    setFocusMode(false)
    if (compact) {
      setNotebookOpen(false)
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
                aria-label="Offline · Retry"
                title="Retry connection"
                disabled={!navigator.onLine}
                onClick={() => window.location.reload()}
              >
                <WifiOff size={16} aria-hidden="true" />
                <span>Offline · Retry</span>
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
        onTouchStartCapture={(event) => {
          swipe.current = null
          if (!compact || notebookOpen || event.touches.length !== 1) return
          const target = event.target
          if (
            !(target instanceof Element) ||
            target.closest('input, textarea, select, [contenteditable], dialog')
          )
            return
          const { clientX: x, clientY: y } = event.touches[0]
          if (menuOpen || x <= 28) swipe.current = { x, y }
        }}
        onTouchCancelCapture={() => {
          swipe.current = null
        }}
        onTouchEndCapture={(event) => {
          const start = swipe.current
          swipe.current = null
          const end = event.changedTouches[0]
          if (
            !start ||
            !end ||
            event.touches.length ||
            window.getSelection()?.isCollapsed === false
          )
            return
          const dx = end.clientX - start.x
          if ((menuOpen ? -dx : dx) < 64 || Math.abs(dx) <= Math.abs(end.clientY - start.y) * 2)
            return
          // Only the edge gesture belongs to navigation. Leave interior swipes to the reader.
          event.stopPropagation()
          setFocusMode(false)
          setMenuOpen(!menuOpen)
        }}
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
                  const Icon = icons[route]
                  return (
                    <NavLink
                      destination={route === 'bible.index' ? resumeUrl(lastVisit) : undefined}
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
                  <NavLink
                    route="settings.account"
                    className="sidebar-layout__item"
                    title="Account"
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
              ))}
            <NavLink
              route="settings.index"
              title={`Settings · ${version}`}
              className="sidebar-layout__item"
            >
              <Settings size={14} />
              <span className="app-sidebar__text">Settings</span>
              <small className="app-sidebar__text app-sidebar__version" aria-hidden>
                {version}
              </small>
            </NavLink>
          </div>
        </nav>

        <div
          className="app-main"
          inert={compact && menuOpen}
          onClickCapture={(event) => {
            const control = (event.target as Element).closest('button,a')
            if (focused && control && !control.closest('.bible-reading__pagination'))
              setFocusMode(false)
          }}
        >
          <ReaderSession value={session}>
            <SinglePaneReader value={singlePane}>{children}</SinglePaneReader>
          </ReaderSession>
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
