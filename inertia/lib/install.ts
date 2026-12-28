import { useSyncExternalStore } from 'react'

type InstallPrompt = Event & { prompt(): Promise<unknown> }
type InstallState = 'installed' | 'manual' | InstallPrompt

const standalone = window.matchMedia('(display-mode: standalone)')
const listeners = new Set<() => void>()
let state: InstallState =
  standalone.matches || ('standalone' in navigator && navigator.standalone) ? 'installed' : 'manual'

function update(next: InstallState) {
  state = next
  for (const notify of listeners) notify()
}

// Chrome can offer installation before the reader navigates to Offline downloads.
window.addEventListener('beforeinstallprompt', (event) => {
  if (state === 'installed') return
  event.preventDefault()
  update(event as InstallPrompt)
})
window.addEventListener('appinstalled', () => update('installed'))
standalone.addEventListener('change', () => update(standalone.matches ? 'installed' : 'manual'))

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useInstall() {
  return useSyncExternalStore(subscribe, () => state)
}

export async function install() {
  if (typeof state === 'string') return
  const offer = state
  // Native prompts are single-use, including when the user dismisses one.
  update('manual')
  try {
    await offer.prompt()
  } catch {
    // The browser menu remains available if the prompt expires.
  }
}
