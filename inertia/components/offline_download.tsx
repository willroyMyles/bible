import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import NavLink from '~/components/nav_link'
import { CheckCircle2, Download, RefreshCw, Trash2 } from 'lucide-react'
import { offlineManifest, offlinePrefix, offlineWorker } from '../../shared/offline.js'
import { translations } from '../../shared/reader_study.js'
import { useOffline } from '~/hooks/use_offline'

type State = 'checking' | 'available' | 'downloading' | 'ready' | 'failed' | 'unsupported'
export type SavedBible = { cache: Cache; files: string[]; savedAt: string | null }

const DownloadContext = createContext<{
  state: State
  saved: SavedBible | null
  progress: number
  download: () => void
  remove: () => void
} | null>(null)

export function useDownload() {
  return useContext(DownloadContext)!
}

const ours = (registration?: ServiceWorkerRegistration) =>
  registration?.active?.scriptURL === location.origin + offlineWorker

export function OfflineProvider({ children }: { children: ReactNode }) {
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'caches' in window &&
    'DecompressionStream' in window
  const [state, setState] = useState<State>(supported ? 'checking' : 'unsupported')
  const [saved, setSaved] = useState<SavedBible | null>(null)
  const [progress, setProgress] = useState(0)

  const verifyDownload = useCallback(async () => {
    const names = await caches.keys()
    for (const name of names.filter((key) => key.startsWith(offlinePrefix))) {
      const cache = await caches.open(name)
      const manifest = await cache.match(offlineManifest)
      if (!manifest) continue
      const files: string[] = await manifest.json()
      const entries = await cache.keys()
      const paths = new Set(entries.map((entry) => new URL(entry.url).pathname))
      if (files.every((file) => paths.has(file))) {
        setSaved({ cache, files, savedAt: manifest.headers.get('X-Saved-At') })
        setState('ready')
        return
      }
    }
    setState('failed')
  }, [])

  const watch = useCallback(
    (worker: ServiceWorker) => {
      function changed() {
        if (worker.state === 'activated' || worker.state === 'redundant') {
          worker.removeEventListener('statechange', changed)
          if (worker.state === 'activated') void verifyDownload().catch(() => setState('failed'))
          else setState('failed')
        } else setState('downloading')
      }
      worker.addEventListener('statechange', changed)
      changed()
    },
    [verifyDownload]
  )

  useEffect(() => {
    if (!supported) return
    const check = async () => {
      const registration = await navigator.serviceWorker.getRegistration('/')
      if (registration?.installing) {
        watch(registration.installing)
        return
      }
      if (!ours(registration)) {
        setState('available')
        return
      }
      await verifyDownload()
    }
    const message = (event: MessageEvent) => {
      if (event.data?.type === 'bible-download') setProgress(event.data.percent)
    }
    const activated = () => void check().catch(() => setState('failed'))
    navigator.serviceWorker.addEventListener('message', message)
    navigator.serviceWorker.addEventListener('controllerchange', activated)
    activated()
    return () => {
      navigator.serviceWorker.removeEventListener('message', message)
      navigator.serviceWorker.removeEventListener('controllerchange', activated)
    }
  }, [supported, watch, verifyDownload])

  async function download() {
    setState('downloading')
    setProgress(0)
    try {
      if (state === 'failed') {
        const existing = await navigator.serviceWorker.getRegistration('/')
        if (ours(existing)) await existing!.unregister()
      }
      const registration = await navigator.serviceWorker.register(offlineWorker, {
        type: 'module',
        updateViaCache: 'none',
      })
      const worker = registration.installing ?? registration.waiting ?? registration.active
      if (!worker) throw new Error('Installation failed')
      watch(worker)
    } catch {
      setState('failed')
    }
  }

  async function remove() {
    setState('checking')
    try {
      const registration = await navigator.serviceWorker.getRegistration('/')
      if (ours(registration)) await registration!.unregister()
      for (const name of await caches.keys()) {
        if (name.startsWith(offlinePrefix)) await caches.delete(name)
      }
      setSaved(null)
      setState('available')
    } catch {
      setState('failed')
    }
  }

  return (
    <DownloadContext.Provider value={{ state, saved, progress, download, remove }}>
      {children}
    </DownloadContext.Provider>
  )
}

export default function OfflineDownload({ compact = false }: { compact?: boolean }) {
  const { state, progress, download, remove } = useDownload()
  const offline = useOffline()
  const ready = state === 'ready'
  const busy = state === 'downloading'
  const failed = state === 'failed'
  const unsupported = state === 'unsupported'
  const label =
    state === 'checking'
      ? 'Checking…'
      : ready
        ? 'Ready offline'
        : busy
          ? `Downloading ${progress}%`
          : failed
            ? 'Retry download'
            : 'Download Bible'
  const Icon = ready ? CheckCircle2 : busy || failed ? RefreshCw : Download
  const className = compact ? 'sidebar-layout__item' : 'btn btn--secondary'
  const content = (
    <>
      <Icon size={15} />
      <span className={compact ? 'app-sidebar__text' : undefined} aria-live="polite">
        {label}
        {!compact && !ready && !busy && state !== 'checking' && ' · 22 MB'}
      </span>
    </>
  )
  const control = unsupported ? null : ready ? (
    <NavLink route="downloads" className={className} title="View offline downloads">
      {content}
    </NavLink>
  ) : (
    <button
      type="button"
      className={className}
      disabled={busy || state === 'checking' || offline}
      onClick={download}
      title="Download Bible (22 MB). Maps, names, word studies, plans, devotionals, ESV and sync require internet."
    >
      {content}
    </button>
  )
  if (compact)
    return (
      <>
        {control}
        {!ready && !busy && !unsupported && !failed && (
          <NavLink route="downloads" className="app-sidebar__text offline-coverage il">
            What works offline?
          </NavLink>
        )}
      </>
    )
  return (
    <section className="section offline-download" aria-label="Offline reading">
      <div className="section__header">
        <h2 className="section__title">Offline reading</h2>
        <p className="section__description">
          Read all {translations.length} translations, search Scripture and edit study notes without
          a connection. Includes commentary, cross-references, topics and the family tree. Maps,
          names, word studies, plans, devotionals, ESV, external resources and account sync require
          internet access.
        </p>
      </div>
      <div className="study-actions">
        {control}
        {ready && !offline && (
          <button type="button" className="btn btn--ghost" onClick={remove}>
            <Trash2 size={15} />
            Remove download
          </button>
        )}
      </div>
      {busy && <progress value={progress} max={100} aria-label="Bible download progress" />}
      <p role="status" className="section__description">
        {unsupported
          ? 'Use a browser with offline storage over HTTPS or localhost.'
          : failed
            ? 'Download failed. Check your connection and available storage, then try again.'
            : ready
              ? 'Saved in this browser. Removing the download keeps your notes and progress.'
              : busy
                ? 'Keep the app open until the download finishes.'
                : offline
                  ? 'Reconnect to download the Bible.'
                  : null}
      </p>
    </section>
  )
}
