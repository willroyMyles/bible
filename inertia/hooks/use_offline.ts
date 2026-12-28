import { offlineWorker } from '../../shared/offline.js'
import { usePage } from '@inertiajs/react'
import { useSyncExternalStore } from 'react'

function subscribe(notify: () => void) {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
  }
}

export function useOffline() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true
  )
  const { props } = usePage()
  return !online || props.offline === true
}

export function isOfflineWorker(registration?: ServiceWorkerRegistration) {
  return registration?.active?.scriptURL.split('?')[0] === location.origin + offlineWorker
}
