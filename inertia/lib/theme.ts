const THEME = 'app_theme'
const PALETTE = 'app_palette'
const ONE_YEAR = 60 * 60 * 24 * 365

export const palettes = {
  'classic': 'Classic',
  'pappayrus': 'Pappayrus',
  'schema': 'Schema',
  'nord': 'Nord',
  'tokyo-night': 'Tokyo Night',
  'catppuccin': 'Catppuccin',
} as const
type Palette = keyof typeof palettes
type Mode = 'light' | 'dark' | 'system'

const root = document.documentElement
const system = window.matchMedia('(prefers-color-scheme: dark)')

function read(key: string) {
  // A browser can still return an old cookie after silently ignoring a write.
  try {
    const value = localStorage.getItem(key)
    if (value) return value
  } catch {}
  try {
    const value = document.cookie.split('; ').find((entry) => entry.startsWith(key + '='))
    if (value) return value.slice(key.length + 1)
  } catch {}
}

function save(key: string, value: string) {
  try {
    document.cookie = `${key}=${value}; path=/; max-age=${ONE_YEAR}; samesite=lax`
  } catch {}
  try {
    localStorage.setItem(key, value)
  } catch {}
}

export function currentTheme() {
  return root.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function currentMode(): Mode {
  return root.dataset.mode === 'system' ? 'system' : currentTheme()
}

export function currentPalette() {
  return root.dataset.palette ?? 'classic'
}

function applyMode(mode: Mode) {
  root.dataset.mode = mode
  root.dataset.theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode
}

export function setMode(mode: Mode) {
  applyMode(mode)
  save(THEME, mode)
}

export function setPalette(palette: Palette) {
  root.dataset.palette = palette
  save(PALETTE, palette)
}

export function toggleTheme() {
  setMode(currentTheme() === 'dark' ? 'light' : 'dark')
}

function restoreTheme() {
  // If storage is blocked, refocusing the window must keep the current selection.
  const mode = read(THEME) ?? currentMode()
  const palette = read(PALETTE) ?? currentPalette()
  applyMode(mode === 'dark' || mode === 'system' ? mode : 'light')
  root.dataset.palette = palette && Object.hasOwn(palettes, palette) ? palette : 'classic'
}

export function initializeTheme() {
  restoreTheme()
  system.addEventListener('change', () => {
    if (currentMode() === 'system') applyMode('system')
  })
  window.addEventListener('storage', (event) => {
    if (event.key === THEME || event.key === PALETTE) restoreTheme()
  })
  window.addEventListener('pageshow', restoreTheme)
  window.addEventListener('focus', restoreTheme)
  return currentTheme()
}

export function subscribeTheme(notify: () => void) {
  const observer = new MutationObserver(notify)
  observer.observe(root, { attributeFilter: ['data-theme', 'data-mode', 'data-palette'] })
  return () => observer.disconnect()
}
