import { router } from '@inertiajs/react'

const ownerKey = 'bible.shared-device.owner'
const changeKey = 'bible.shared-device.changed'
let scope = ''
export const workspaceKey = (key: string) => scope + key
export function workspaceOwner() {
  try {
    return localStorage.getItem(ownerKey)
  } catch {
    return null
  }
}
export function shareDevice(id: number, enabled: boolean) {
  if (enabled) localStorage.setItem(ownerKey, String(id))
  else if (workspaceOwner() === String(id)) localStorage.removeItem(ownerKey)
  location.reload()
}
function prefix(id?: number) {
  const owner = workspaceOwner()
  return !owner || String(id) === owner ? '' : 'isolated:' + (id ?? 'guest') + ':'
}
export function checkWorkspace(id?: number) {
  if (scope !== prefix(id) && location.pathname !== '/account/recovery') {
    // Never leave a previous account's content visible during the reload.
    document.documentElement.style.visibility = 'hidden'
    location.reload()
  }
}
export async function initializeWorkspace(id: number | undefined, downloaded: boolean) {
  // Keep existing work in place for the owner. Never trust cached Inertia history
  // or a downloaded, anonymous shell to establish a shared-device identity.
  if (workspaceOwner() && downloaded) {
    id = undefined
    if (navigator.onLine)
      try {
        const response = await fetch('/version.json', {
          headers: { 'X-Bible-Session': '1' },
          cache: 'no-store',
          signal: AbortSignal.timeout(4000),
        })
        const session = await response.json()
        id = session.account?.id
      } catch {}
  }
  scope = prefix(id)
  window.addEventListener('storage', (event) => {
    if (event.key === ownerKey || event.key === changeKey || event.key === null) location.reload()
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && workspaceOwner()) location.reload()
  })
  router.on('success', ({ detail: { page } }) => {
    if (!workspaceOwner() || page.props.offlineBundles) return
    const next = page.props.account?.id
    if (next !== id && page.url.split('?')[0] !== '/account/recovery') {
      localStorage.setItem(changeKey, String(Date.now()))
      checkWorkspace(next)
    }
  })
}
