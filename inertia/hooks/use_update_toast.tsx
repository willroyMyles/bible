import { checkWorkspace, workspaceOwner } from '~/lib/workspace'
import type { Data } from '@generated/data'
import { createContext, useEffect, useRef, useState } from 'react'
import { router, usePage } from '@inertiajs/react'
import { Check, X } from 'lucide-react'
import { toast } from 'sonner'
import { offlineManifest } from '../../shared/offline.js'
import { isOfflineWorker } from './use_offline'

// Keep the launch version in HTML so a patch bump doesn't change every JS chunk.
export const currentVersion = document.documentElement.dataset.bibleVersion ?? '0.0.0'
const toastId = 'app-update'
const updateOptions = {
  id: toastId,
  className: 'update-toast',
  position: 'bottom-right',
  duration: Infinity,
} as const
let dismissed: string | undefined
let updating = false

type Session = { canImport?: boolean; account: Data.SharedProps['account']; esvEnabled: boolean }
export const ReaderSession = createContext<Session>({ account: null, esvEnabled: false })
export let assetVersion: string | undefined
const interval = 5 * 60 * 1000

async function latestVersion(session = false) {
  const response = await fetch('/version.json', {
    cache: 'no-store',
    credentials: session ? 'same-origin' : 'omit',
    headers: session ? { 'X-Bible-Session': '1' } : undefined,
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error('Version check failed')
  const { version, account, canImport } = await response.json()
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error('Invalid app version')
  }
  if (version === currentVersion)
    assetVersion = response.headers.get('X-Inertia-Version') ?? undefined
  return { version, account, canImport, esvEnabled: response.headers.get('X-Bible-ESV') === '1' }
}

function newer(version: string) {
  return version.localeCompare(currentVersion, 'en', { numeric: true }) > 0
}

export async function checkForUpdates() {
  if (updating) return 'updating'
  const { version } = await latestVersion()
  if (updating) return 'updating'
  if (!newer(version)) return 'current'
  // A manual check can reopen an offer dismissed earlier in this session.
  offerUpdate(version)
  return 'available'
}

function showProgress(label: string, percent?: number) {
  toast(label, {
    ...updateOptions,
    dismissible: false,
    action: null,
    description: (
      <div className="update-toast__progress">
        <div role="progressbar" aria-label="Update progress" aria-valuenow={percent}>
          <span style={{ width: percent === undefined ? '35%' : `${percent}%` }} />
        </div>
        {percent !== undefined && <span>{percent}%</span>}
      </div>
    ),
  })
}

async function updateDownload(registration: ServiceWorkerRegistration, version: string) {
  showProgress('Updating offline files…')
  const listeners = new AbortController()
  navigator.serviceWorker.addEventListener(
    'message',
    ({ data }) => {
      if (data?.type === 'bible-download') showProgress('Updating offline files…', data.percent)
    },
    { signal: listeners.signal }
  )
  try {
    if (!registration.installing && !registration.waiting) await registration.update()
    const next = registration.installing ?? registration.waiting ?? registration.active
    if (!next) throw new Error('Missing offline worker')
    await new Promise<void>((resolve, reject) => {
      const changed = () => {
        if (next.state === 'activated') resolve()
        else if (next.state === 'redundant') reject(new Error('Download failed'))
        else if (next.state !== 'installing') showProgress('Installing update…')
      }
      next.addEventListener('statechange', changed, { signal: listeners.signal })
      changed()
    })
  } finally {
    listeners.abort()
  }
  // update() can resolve without replacing the worker. Reloading then opens the old copy.
  const saved = await caches.match(offlineManifest)
  return saved?.headers.get('X-Bible-Version') === version
}

async function update(offered: string) {
  if (updating) return
  updating = true
  showProgress('Checking for updates…')
  try {
    const { version } = await latestVersion()
    if (!newer(version)) {
      toast.dismiss(toastId)
      return
    }
    const registration = await navigator.serviceWorker?.getRegistration('/')
    if (registration && isOfflineWorker(registration)) {
      if (!(await updateDownload(registration, version))) {
        offerUpdate(version, 'Offline files aren’t ready. Try again later.')
        return
      }
    }
    showProgress('Reloading…', 100)
    try {
      sessionStorage.setItem(toastId, version)
    } catch {
      // A browser may block storage while still allowing a reload.
    }
    window.location.reload()
  } catch {
    offerUpdate(offered, 'Check your connection and try again.')
  } finally {
    updating = false
  }
}

function offerUpdate(version: string, error?: string) {
  toast(error ? `Couldn’t update to v${version}` : `Update to v${version}?`, {
    ...updateOptions,
    description: error ?? 'This page will reload.',
    dismissible: true,
    action: <UpdateActions version={version} />,
    onDismiss: () => {
      dismissed = version
    },
  })
}

function UpdateActions({ version }: { version: string }) {
  return (
    <div className="update-toast__actions">
      <button
        type="button"
        className="btn btn--primary"
        aria-label="Update now"
        title="Update now"
        onClick={() => update(version)}
      >
        <Check size={20} strokeWidth={2.4} aria-hidden />
      </button>
      <button
        type="button"
        className="btn btn--ghost"
        aria-label="Dismiss update"
        title="Dismiss update"
        onClick={() => toast.dismiss(toastId)}
      >
        <X size={19} aria-hidden />
      </button>
    </div>
  )
}

export function useUpdateToast() {
  const { props, url } = usePage()
  // Inertia keeps the layout mounted across pages. Ignore chapter and filter changes.
  const local = !!props.offlineBundles
  const path = local ? null : url.split(/[?#]/)[0]
  const reconnect = props.offline === true
  const [session, setSession] = useState<Session>({
    account: props.account,
    canImport: props.canImport,
    esvEnabled: props.esvEnabled === true,
  })
  // Keep server-provided account state in this tab only, never in the public download.
  if (!local && (session.account !== props.account || session.canImport !== props.canImport))
    setSession({ ...session, account: props.account, canImport: props.canImport })
  const lastCheck = useRef(0)
  const offered = useRef<string | undefined>(undefined)
  useEffect(() => {
    // If a server returned the old page, don't immediately offer the same reload again.
    try {
      const target = sessionStorage.getItem(toastId)
      if (target) {
        sessionStorage.removeItem(toastId)
        if (newer(target)) {
          dismissed = target
          toast.error(`Still on v${currentVersion}. Reload later to try again.`, {
            position: 'bottom-right',
          })
        }
      }
    } catch {
      // Session storage is optional.
    }
  }, [])

  useEffect(() => {
    let checking = false
    const listeners = new AbortController()
    const { signal } = listeners

    async function check() {
      if (checking || document.hidden || !navigator.onLine) return
      if (local && !reconnect && Date.now() - lastCheck.current < interval) return
      checking = true
      try {
        const restoreSession = !!workspaceOwner() || (local && (reconnect || !lastCheck.current))
        const { version, account, esvEnabled, canImport } = await latestVersion(restoreSession)
        if (signal.aborted || !navigator.onLine) return
        if (restoreSession) checkWorkspace(account?.id)
        lastCheck.current = Date.now()
        setSession((previous) => {
          const user = restoreSession ? (account ?? null) : previous.account
          const operator = restoreSession ? canImport : previous.canImport
          if (
            user === previous.account &&
            esvEnabled === previous.esvEnabled &&
            previous.canImport === operator
          )
            return previous
          return { account: user, esvEnabled, canImport: operator }
        })
        if (reconnect) {
          router.visit(window.location.href, {
            replace: true,
            preserveScroll: true,
            preserveState: true,
            showProgress: false,
          })
          return
        }
        if (updating || version === offered.current || version === dismissed || !newer(version))
          return
        offered.current = version
        offerUpdate(version)
      } catch {
        // An unreachable server should never interrupt reading.
      } finally {
        checking = false
      }
    }

    void check()
    const timer = window.setInterval(check, reconnect ? 15000 : interval)
    window.addEventListener(
      'pageshow',
      (event) => {
        if (event.persisted) void check()
      },
      { signal }
    )
    window.addEventListener('online', check, { signal })
    window.addEventListener('focus', check, { signal })
    document.addEventListener('visibilitychange', check, { signal })
    return () => {
      listeners.abort()
      window.clearInterval(timer)
    }
  }, [reconnect, local, path])
  return session
}
