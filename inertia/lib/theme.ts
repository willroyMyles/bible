const KEY = 'app_theme'
const ONE_YEAR = 60 * 60 * 24 * 365

export function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function restoreTheme() {
  // The server and standalone atlas share the cookie. Some browsers block it.
  let saved
  try {
    saved = document.cookie.match(/(?:^|;\s*)app_theme=(dark|light)(?:;|$)/)?.[1]
  } catch {}
  if (!saved) {
    try {
      saved = localStorage.getItem(KEY)
    } catch {}
  }
  if (saved === 'dark' || saved === 'light') document.documentElement.dataset.theme = saved
  return currentTheme()
}

export function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  try {
    document.cookie = `${KEY}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`
  } catch {}
  try {
    localStorage.setItem(KEY, next)
  } catch {}
}

export function subscribeTheme(notify: () => void) {
  const observer = new MutationObserver(notify)
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) restoreTheme()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', restoreTheme)
  window.addEventListener('focus', restoreTheme)
  return () => {
    observer.disconnect()
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pageshow', restoreTheme)
    window.removeEventListener('focus', restoreTheme)
  }
}
