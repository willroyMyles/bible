import { downloadArticles } from '~/offline/articles'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import NavLink from '~/components/nav_link'
import { CheckCircle2, Download, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { checkForUpdates } from '~/hooks/use_update_toast'
import {
  articlesPath,
  selectedBundles,
  allBundles,
  type OfflineBundle,
  libraryPath,
  offlineManifest,
  offlinePrefix,
  offlineWorker,
} from '../../shared/offline.js'
import { useOffline, isOfflineWorker } from '~/hooks/use_offline'
import { usePage } from '@inertiajs/react'

type State = 'checking' | 'available' | 'downloading' | 'ready' | 'failed' | 'unsupported'
export type SavedBible = {
  cache: Cache
  files: string[]
  bundles: OfflineBundle[]
  savedAt: string | null
}

const DownloadContext = createContext<{
  state: State
  saved: SavedBible | null
  progress: number
  download: (bundles: OfflineBundle[], full?: boolean) => void
  saving: boolean
  articleCount: number
  articleError: boolean
  saveArticles: () => void
  remove: () => void
  verifyDownload: () => Promise<void>
} | null>(null)

export function useDownload() {
  return useContext(DownloadContext)!
}

export function useDownloadedBundles() {
  const { props } = usePage()
  const { saved, state } = useDownload()
  return (
    saved?.bundles ??
    (state === 'checking' ? (props.offlineBundles as OfflineBundle[] | undefined) : undefined)
  )
}

export function useAvailableBundles() {
  const offline = useOffline()
  const downloaded = useDownloadedBundles()
  return offline && downloaded ? downloaded : allBundles
}

export function OfflineProvider({ children }: { children: ReactNode }) {
  const supported =
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'caches' in window &&
    'DecompressionStream' in window
  const [state, setState] = useState<State>(supported ? 'checking' : 'unsupported')
  const [saved, setSaved] = useState<SavedBible | null>(null)
  const [progress, setProgress] = useState(0)

  const [articleCount, setArticleCount] = useState(0)
  const [saving, setSaving] = useState(false)
  const [articleError, setArticleError] = useState(false)
  const verifyDownload = useCallback(async () => {
    const names = await caches.keys()
    for (const name of names.filter((key) => key.startsWith(offlinePrefix))) {
      const cache = await caches.open(name)
      const manifest = await cache.match(offlineManifest)
      if (!manifest) continue
      const files: string[] = await manifest.json()
      const entries = await cache.keys()
      const paths = new Set(entries.map((entry) => new URL(entry.url).pathname))
      const bundles = selectedBundles(manifest.headers.get('X-Offline-Bundles'))
      if (
        files.some((path) => path.startsWith('/assets/offline-kjv-')) &&
        files.every((file) => paths.has(file))
      ) {
        const articles = await cache.match(articlesPath)
        if (articles) files.push(articlesPath)
        const count = Number(articles?.headers.get('X-Article-Count') ?? 0)
        setArticleCount(count)
        if (!articles) setArticleError(false)
        if (articles) {
          const library = await cache.match(libraryPath)
          setArticleError(count < Number(library?.headers.get('X-Offline-Devotionals')))
        }
        setSaved({ cache, files, bundles, savedAt: manifest.headers.get('X-Saved-At') })
        setState('ready')
        return
      }
    }
    setState('failed')
  }, [])

  useEffect(() => {
    if (!saving || !saved || state !== 'ready') return
    const controller = new AbortController()
    void downloadArticles(saved.cache, controller.signal, setArticleCount)
      .then((complete) => {
        if (!controller.signal.aborted) setArticleError(!complete)
      })
      .catch(() => {
        if (!controller.signal.aborted) setArticleError(true)
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSaving(false)
          void verifyDownload().catch(() => setArticleError(true))
        }
      })
    return () => controller.abort()
  }, [saved, saving, state, verifyDownload])

  const watch = useCallback(
    (worker: ServiceWorker) => {
      function changed() {
        if (worker.state === 'activated' || worker.state === 'redundant') {
          worker.removeEventListener('statechange', changed)
          if (worker.state === 'activated') void verifyDownload().catch(() => setState('failed'))
          else {
            setSaving(false)
            setState('failed')
          }
        } else setState('downloading')
      }
      worker.addEventListener('statechange', changed)
      changed()
    },
    [verifyDownload]
  )

  useEffect(() => {
    if (!supported) return
    const listeners = new AbortController()
    const updating = (event: Event) => {
      const registration = event.currentTarget as ServiceWorkerRegistration
      if (registration.installing) watch(registration.installing)
    }
    const check = async () => {
      const registration = await navigator.serviceWorker.getRegistration('/')
      if (listeners.signal.aborted) return
      registration?.addEventListener('updatefound', updating, { signal: listeners.signal })
      if (registration?.installing) {
        watch(registration.installing)
        return
      }
      if (!isOfflineWorker(registration)) {
        setState('available')
        return
      }
      await verifyDownload()
    }
    const message = (event: MessageEvent) => {
      if (event.data?.type === 'bible-download') setProgress(event.data.percent)
      if (event.data?.type === 'bible-activated') activated()
    }
    const activated = () => void check().catch(() => setState('failed'))
    navigator.serviceWorker.addEventListener('message', message)
    navigator.serviceWorker.addEventListener('controllerchange', activated)
    activated()
    return () => {
      listeners.abort()
      navigator.serviceWorker.removeEventListener('message', message)
      navigator.serviceWorker.removeEventListener('controllerchange', activated)
    }
  }, [supported, watch, verifyDownload])

  async function download(bundles: OfflineBundle[], full = false) {
    setSaving(full)
    setArticleError(false)
    setState('downloading')
    setProgress(0)
    try {
      if (state === 'failed' && !saved) {
        const existing = await navigator.serviceWorker.getRegistration('/')
        if (isOfflineWorker(existing)) await existing!.unregister()
      }
      void navigator.storage?.persist?.().catch(() => false)
      const selection = selectedBundles(bundles.join(',')).join(',')
      const registration = await navigator.serviceWorker.register(
        offlineWorker + '?bundles=' + selection,
        {
          type: 'module',
          updateViaCache: 'none',
        }
      )
      const worker = registration.installing ?? registration.waiting ?? registration.active
      if (!worker) throw new Error('Installation failed')
      watch(worker)
    } catch {
      setSaving(false)
      setState('failed')
    }
  }

  async function remove() {
    setSaving(false)
    setArticleError(false)
    setState('checking')
    try {
      const registration = await navigator.serviceWorker.getRegistration('/')
      if (isOfflineWorker(registration)) await registration!.unregister()
      for (const name of await caches.keys()) {
        if (name.startsWith(offlinePrefix)) await caches.delete(name)
      }
      setArticleCount(0)
      setSaved(null)
      setState('available')
    } catch {
      setState('failed')
    }
  }

  return (
    <DownloadContext.Provider
      value={{
        state,
        saved,
        progress,
        download,
        remove,
        verifyDownload,
        saving,
        articleCount,
        articleError,
        saveArticles: () => setSaving(true),
      }}
    >
      {children}
    </DownloadContext.Provider>
  )
}

export function CheckForUpdatesButton({
  compact = false,
  onUpdateAvailable,
  onNotice,
}: {
  compact?: boolean
  onUpdateAvailable?: () => void
  onNotice?: (message: string) => void
}) {
  const offline = useOffline()
  const [checking, setChecking] = useState(false)
  async function check() {
    setChecking(true)
    onNotice?.('')
    try {
      const result = await checkForUpdates()
      if (result === 'available') {
        onUpdateAvailable?.()
        return
      }
      const message = result === 'current' ? 'You’re up to date.' : 'Update in progress…'
      if (onNotice) onNotice(message)
      else toast.success(message)
    } catch {
      const message = 'Couldn’t check for updates. Check your connection and try again.'
      if (onNotice) onNotice(message)
      else toast.error(message)
    } finally {
      setChecking(false)
    }
  }
  const checkLabel = checking ? 'Checking for updates…' : 'Check for updates'
  return (
    <button
      type="button"
      className={compact ? 'app-icon-button' : 'btn btn--secondary offline-check'}
      aria-label={checkLabel}
      title={offline ? 'Connect to check for updates' : checkLabel}
      disabled={offline || checking}
      aria-busy={checking}
      onClick={check}
    >
      <RefreshCw size={15} aria-hidden />
      {!compact && checkLabel}
    </button>
  )
}

export default function OfflineDownload({
  compact = false,
  onUpdateAvailable,
}: {
  compact?: boolean
  onUpdateAvailable?: () => void
}) {
  const { state, progress, remove, saving, articleError } = useDownload()
  const offline = useOffline()
  const [notice, setNotice] = useState('')
  const ready = state === 'ready'
  const busy = state === 'downloading'
  const label = ready
    ? saving
      ? 'Saving devotionals…'
      : articleError
        ? 'Finish download'
        : 'Ready offline'
    : busy
      ? `Downloading ${progress}%`
      : state === 'checking'
        ? 'Checking…'
        : 'Offline downloads'
  const readyOffline = ready && !saving && !articleError
  const Icon = readyOffline ? CheckCircle2 : busy ? RefreshCw : Download
  const control = (
    <NavLink
      route="downloads"
      className={compact ? 'sidebar-layout__item' : 'btn btn--secondary'}
      title="View offline downloads"
    >
      <Icon size={15} />
      <span className={compact ? 'app-sidebar__text' : undefined} aria-live="polite">
        {label}
      </span>
    </NavLink>
  )
  if (compact) {
    return (
      <div className="app-sidebar__offline">
        {control}
        <CheckForUpdatesButton compact />
      </div>
    )
  }
  if (state === 'unsupported') {
    const insecure = typeof window !== 'undefined' && !window.isSecureContext
    const address = import.meta.env.DEV && import.meta.env.VITE_LAN_HTTPS_URL
    return (
      <section className="section offline-download" aria-label="Offline reading">
        <h2 className="section__title">
          {insecure ? 'Offline downloads require HTTPS' : 'Offline storage is unavailable'}
        </h2>
        <p role="status" className="section__description">
          {insecure
            ? 'You can read online here. To save the Bible on this device, open the secure site and download it there.'
            : 'Open this page in a current version of Safari or Chrome with site storage enabled.'}
        </p>
        {onUpdateAvailable && (
          <div className="study-actions">
            <CheckForUpdatesButton onUpdateAvailable={onUpdateAvailable} onNotice={setNotice} />
          </div>
        )}
        {notice && <p role="status">{notice}</p>}
        {insecure && address && (
          <div className="study-actions">
            <a className="btn btn--primary" href={new URL('/downloads', address).href}>
              Open secure downloads
            </a>
          </div>
        )}
      </section>
    )
  }
  return (
    <section className="section offline-download" aria-label="Offline reading">
      <div className="section__header">
        <h2 className="section__title">Offline reading</h2>
        <p className="section__description">
          {ready
            ? 'Manage saved translations and study bundles. Removing the download keeps your notes and progress.'
            : 'Choose which Bible translations and study tools to save on this device.'}
        </p>
      </div>
      <div className="study-actions">
        {control}
        <CheckForUpdatesButton onUpdateAvailable={onUpdateAvailable} onNotice={setNotice} />
        {ready && !offline && !saving && (
          <button type="button" className="btn btn--ghost" onClick={remove}>
            <Trash2 size={15} />
            Remove download
          </button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {busy && <progress value={progress} max={100} aria-label="Bible download progress" />}
    </section>
  )
}
