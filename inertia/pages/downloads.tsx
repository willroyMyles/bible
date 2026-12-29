import DownloadBundles from '~/components/download_bundles'
import { requiredBundle, libraryPath, offlineStart, loadOfflineFile } from '../../shared/offline.js'
import { Link } from '@adonisjs/inertia/react'
import { useEffect, useState } from 'react'
import {
  BookOpen,
  MapPinned,
  ChartGantt,
  Languages,
  ListChecks,
  Heart,
  BookUser,
  RefreshCw,
  CheckCircle2,
  ChevronRight,
  GitBranch,
  House,
  Library,
  NotebookPen,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react'
import OfflineDownload, {
  CheckForUpdatesButton,
  useDownload,
  type SavedBible,
} from '~/components/offline_download'
import Page from '~/components/page'
import { install, useInstall } from '~/lib/install'
import { useOffline } from '~/hooks/use_offline'
import AppLayout from '~/layouts/app'
import { translations } from '../../shared/reader_study.js'
import '~/css/downloads.css'

const tools = [
  {
    icon: BookOpen,
    name: 'Bible reader',
    href: '/bible',
    detail: 'Scripture search and both reading fonts',
  },
  {
    icon: GitBranch,
    name: 'Cross References',
    href: '/cross-references',
    detail: 'Verse connections, Threads and the reference graph',
  },
  {
    icon: Library,
    name: 'Topics',
    href: '/reference',
    detail: 'Browse subjects and preview passages',
  },
  {
    icon: Users,
    name: 'Family tree',
    href: '/family-tree',
    detail: 'Explore generations and the chronological timeline',
  },
  {
    icon: NotebookPen,
    name: 'Notebook',
    href: '/study-notes',
    detail: 'Read and edit notes stored in this browser',
  },
  {
    icon: House,
    name: 'Study dashboard',
    href: '/dashboard',
    detail: 'View reading progress and activity on this device',
  },

  {
    icon: Languages,
    name: 'Concordance',
    href: '/concordance',
    detail: 'Strong’s, STEPBible and interlinear word studies',
  },
  {
    icon: BookUser,
    name: 'Names',
    href: '/names',
    detail: 'Hebrew spellings, meanings and references',
  },
  {
    icon: MapPinned,
    name: 'Study atlas',
    href: '/atlas?view=map',
    detail: 'Maps, journeys, people and places',
  },
  {
    icon: ChartGantt,
    name: 'Bible timeline',
    href: '/timeline',
    detail: 'Explore events and generations',
  },
  {
    icon: ListChecks,
    name: 'Study plans',
    href: '/study-plans',
    detail: 'Lesson text, discussion questions and progress',
  },
  {
    icon: Heart,
    name: 'Devotionals',
    href: '/devotionals',
    detail: 'Search previews and open Scripture references',
  },
] as const

async function fileSizes({ cache, files }: SavedBible) {
  const entries = await Promise.all(
    files.map(async (file) => {
      const response = await cache.match(file)
      if (!response) throw new Error('Missing file')
      const length = response.headers.get('content-length')
      let bytes = Number(length)
      if (!length || response.headers.has('content-encoding')) {
        const body = await response.blob()
        bytes = body.size
      }
      return [file, bytes] as const
    })
  )
  return new Map(entries)
}

function megabytes(bytes: number) {
  return (bytes / 1_000_000).toFixed(1) + ' MB'
}

function InstallBible() {
  const mode = useInstall()
  const offline = useOffline()
  if (mode === 'installed' || offline) return null
  const appleMobile = 'standalone' in navigator || /iPad|iPhone|iPod/.test(navigator.userAgent)
  return (
    <div className="downloads-install">
      <img src="/icons/bible-192.png" width="44" height="44" alt="" />
      <div>
        <h2 className="section__title">
          {appleMobile ? 'Add Bible to your Home Screen' : 'Bible on your device'}
        </h2>
        <p className="section__description">
          {appleMobile
            ? 'In Safari, tap Share → Add to Home Screen and enable Open as Web App. Open Bible from its icon before downloading. Safari and the app store downloads separately.'
            : mode === 'manual'
              ? 'Choose Install app or Add to Home Screen in your browser menu, if available.'
              : 'Open your last passage from your Home Screen or desktop.'}
        </p>
      </div>
      {typeof mode !== 'string' && (
        <button type="button" className="btn btn--secondary" onClick={install}>
          Install Bible
        </button>
      )}
    </div>
  )
}

function LaunchCheck({ saved }: { saved: SavedBible }) {
  const { download, saving } = useDownload()
  const offline = useOffline()
  const [status, setStatus] = useState<'idle' | 'checking' | 'passed' | 'failed'>('idle')
  const needsUpdate = !saved.files.includes(offlineStart)
  async function check() {
    setStatus('checking')
    try {
      if (!navigator.serviceWorker.controller) throw new Error('Page is not controlled')
      // WebKit may activate a newer copy while this inventory is still open.
      const expected = await caches.match(offlineStart)
      const response = await fetch(offlineStart, {
        headers: { 'X-Bible-Offline-Test': '1' },
        cache: 'no-store',
      })
      if (!expected || !response.ok || (await response.text()) !== (await expected.text())) {
        throw new Error('Saved launch page unavailable')
      }
      setStatus('passed')
    } catch {
      setStatus('failed')
    }
  }
  return (
    <section className="panel downloads-launch">
      <div>
        <h2 className="section__title">Offline launch</h2>
        <p role="status" className="section__description">
          {needsUpdate
            ? 'Connect to Wi-Fi and update your download to save the Home Screen launch page.'
            : status === 'passed'
              ? 'The reader opened its saved start page without using the network.'
              : status === 'failed'
                ? 'The saved page did not load. Reopen the app on Wi-Fi and try again.'
                : 'Check that the reader can load its saved start page before you disconnect.'}
        </p>
      </div>
      {needsUpdate ? (
        <button
          className="btn btn--secondary"
          disabled={offline || saving}
          onClick={() => download(saved.bundles)}
        >
          Update offline copy
        </button>
      ) : (
        <button className="btn btn--secondary" disabled={status === 'checking'} onClick={check}>
          {status === 'checking' ? 'Checking…' : 'Test offline launch'}
        </button>
      )}
    </section>
  )
}

function Inventory({ saved, edit }: { saved: SavedBible; edit: () => void }) {
  const hasLibrary = saved.bundles.includes('library')
  const offline = useOffline()
  const { remove, verifyDownload, articleCount, saving, saveArticles, articleError } = useDownload()
  const [counts, setCounts] = useState<{ names: string | null; devotionals: string | null }>()
  const [refreshing, setRefreshing] = useState(false)
  const [notice, setNotice] = useState('')
  async function refresh() {
    setRefreshing(true)
    setNotice('')
    try {
      const previous = await saved.cache.match(libraryPath)
      const response = await loadOfflineFile(libraryPath, previous)
      if (response.headers.get('X-Offline-Names') === 'unavailable') throw new Error()
      if (response !== previous) {
        await saved.cache.put(libraryPath, response)
        navigator.serviceWorker.controller?.postMessage({ type: 'library-updated' })
      }
      await verifyDownload()
      setNotice('Names and devotional previews updated.')
      if (articleCount > 0) saveArticles()
    } catch {
      setNotice('Could not update the library. Your previous download is still available.')
    } finally {
      setRefreshing(false)
    }
  }
  const [sizes, setSizes] = useState<Map<string, number>>()
  useEffect(() => {
    let active = true
    void saved.cache.match(libraryPath).then((response) => {
      if (active && response)
        setCounts({
          names: response.headers.get('X-Offline-Names'),
          devotionals: response.headers.get('X-Offline-Devotionals'),
        })
    })
    fileSizes(saved)
      .then((result) => {
        if (active) setSizes(result)
      })
      .catch(() => {
        if (active) setSizes(new Map())
      })
    return () => {
      active = false
    }
  }, [saved])

  const editions = translations.flatMap(({ code, name }) => {
    const file = saved.files.find((path) => path.startsWith('/assets/offline-' + code + '-'))
    return file ? [{ code, name, bytes: sizes?.get(file) }] : []
  })
  const total = sizes && Array.from(sizes.values()).reduce((sum, value) => sum + value, 0)
  return (
    <Page
      title="Offline downloads"
      description={
        <span className="downloads-status" role="status">
          <CheckCircle2 size={17} aria-hidden="true" />
          {editions.length} {editions.length === 1 ? 'translation' : 'translations'} saved in this
          browser
          {total ? ' · ' + megabytes(total) : ''}
          {saved.savedAt &&
            ' · ' + new Date(saved.savedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        </span>
      }
      actions={
        <>
          <CheckForUpdatesButton />
          {!offline && (
            <button className="btn btn--secondary" disabled={saving || refreshing} onClick={edit}>
              Change bundles
            </button>
          )}
          <Link href="/bible" className="btn btn--primary">
            <BookOpen size={16} />
            Open Bible
          </Link>
        </>
      }
    >
      <InstallBible />
      <LaunchCheck key={saved.savedAt} saved={saved} />
      <div className="downloads-grid">
        <div className="downloads-aside">
          {hasLibrary && (
            <section className="panel downloads-articles">
              <h2 className="section__title">
                <Heart size={17} />
                Full devotionals
              </h2>
              <p role="status" className="section__description">
                {saving && 'Keep this page open while devotionals download. '}
                {!saving &&
                  !articleError &&
                  articleCount > 0 &&
                  articleCount === Number(counts?.devotionals) && <strong>Ready offline. </strong>}
                {counts &&
                  (Number(counts.devotionals)
                    ? articleCount.toLocaleString() +
                      ' of ' +
                      Number(counts.devotionals).toLocaleString() +
                      ' articles saved for noncommercial reading.'
                    : 'Import previews in Settings, then update the download.')}
              </p>
              {saving ? (
                <progress
                  max={Number(counts?.devotionals) || 1}
                  value={articleCount}
                  aria-label="Devotional download progress"
                />
              ) : (
                articleError && (
                  <p role="alert">
                    Some articles could not be saved. Your previews are available. Try again when
                    connected.
                  </p>
                )
              )}
              {!offline && !saving && counts && articleCount < Number(counts.devotionals) && (
                <button className="btn btn--secondary" disabled={refreshing} onClick={saveArticles}>
                  {articleCount ? 'Resume download' : 'Download full devotionals'}
                </button>
              )}
              {articleCount > 0 && (
                <Link className="btn btn--ghost" href="/devotionals">
                  Read devotionals
                </Link>
              )}
            </section>
          )}
          <section className="panel downloads-panel" aria-labelledby="downloaded-translations">
            <h2 className="section__title" id="downloaded-translations">
              Downloaded translations
            </h2>
            {sizes?.size === 0 && (
              <p role="alert">Couldn’t verify the saved files. Reload to check your download.</p>
            )}
            <ul>
              {editions.map(({ code, name, bytes }) => (
                <li key={code}>
                  <Link href={'/bible?translation=' + code}>
                    <span className="mono">{code.toUpperCase()}</span>
                    <span>{name}</span>
                    {bytes !== undefined && <small>{megabytes(bytes)}</small>}
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="downloads-aside">
          <section className="panel downloads-panel">
            <h2 className="section__title">Available offline</h2>
            <ul>
              {tools
                .filter(({ href }) => {
                  const bundle = requiredBundle(href)
                  return !bundle || saved.bundles.includes(bundle)
                })
                .map(({ icon: Icon, name, href, detail }) => (
                  <li key={href}>
                    <Link href={href}>
                      <Icon size={17} aria-hidden="true" />
                      <span>
                        {name}
                        <small>
                          {href === '/bible' && saved.bundles.includes('references')
                            ? 'Scripture search, passage analysis, commentary and both reading fonts'
                            : href === '/devotionals' && counts
                              ? articleCount.toLocaleString() +
                                ' full articles · ' +
                                Number(counts.devotionals).toLocaleString() +
                                ' previews'
                              : href === '/names' && counts
                                ? counts.names === 'unavailable'
                                  ? 'Library unavailable. Reconnect to update.'
                                  : Number(counts.names).toLocaleString() + ' saved names'
                                : detail}
                        </small>
                      </span>
                      <ChevronRight size={15} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
          <section>
            <h2 className="section__title">
              <Wifi size={16} />
              Requires internet
            </h2>
            <p className="section__description">
              ESV, additional online resources, unsaved articles, streamed audio and video, new
              imports and account sync.
            </p>
          </section>
          <section>
            <h2 className="section__title">Manage download</h2>
            <p className="section__description">
              {offline ? 'Reconnect to remove the download. ' : ''}
              Removing the download keeps your notes, annotations and reading progress.
            </p>
            {!offline && (
              <div className="study-actions">
                {hasLibrary && (
                  <button
                    type="button"
                    className="btn btn--secondary"
                    disabled={refreshing || saving}
                    onClick={refresh}
                  >
                    <RefreshCw size={15} />
                    {refreshing ? 'Updating…' : 'Update names & devotionals'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--ghost"
                  disabled={refreshing || saving}
                  onClick={remove}
                >
                  <Trash2 size={15} /> Remove download
                </button>
              </div>
            )}
            {notice && <p role="status">{notice}</p>}
          </section>
        </div>
      </div>
    </Page>
  )
}

export default function Downloads() {
  const { state, saved } = useDownload()
  const [editing, setEditing] = useState<string | null>()
  if (state === 'ready' && saved && editing !== saved.savedAt)
    return <Inventory saved={saved} edit={() => setEditing(saved.savedAt)} />
  return (
    <Page title="Offline downloads" actions={<CheckForUpdatesButton />}>
      {state === 'unsupported' ? (
        <div className="panel">
          <OfflineDownload />
        </div>
      ) : state === 'checking' ? (
        <p role="status">Checking downloads…</p>
      ) : (
        <>
          <DownloadBundles cancel={() => setEditing(undefined)} />
          {!saved && <InstallBible />}
        </>
      )}
    </Page>
  )
}

Downloads.layout = [AppLayout]
