const menu = document.querySelector('#menu')
const links = document.querySelector('#links')
const site = document.querySelector('.site')
const reference = new URLSearchParams(location.search).get('ref')
const themeToggle = document.querySelector('#themeToggle')

// The atlas is a standalone page. Keep its controls in sync with the reader,
// including when the browser restores a previous page from its back cache.
function showTheme(theme) {
  document.documentElement.dataset.theme = theme
  themeToggle.title = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
  themeToggle.setAttribute('aria-label', themeToggle.title)
}
function syncTheme() {
  applyAtlasTheme()
  showTheme(document.documentElement.dataset.theme)
}
syncTheme()
window.addEventListener('pageshow', syncTheme)
window.addEventListener('focus', syncTheme)
systemTheme.addEventListener('change', syncTheme)
window.addEventListener('storage', (event) => {
  if (event.key === 'app_theme' || event.key === 'app_palette') syncTheme()
})
themeToggle.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  showTheme(next)
  try {
    document.cookie = `app_theme=${next}; path=/; max-age=31536000; samesite=lax`
  } catch {}
  try {
    localStorage.setItem('app_theme', next)
  } catch {}
})

if (reference && /\s\d+(?::\d+(?:[-–]\d+)?)?$/.test(reference)) {
  for (const link of links.querySelectorAll('a[href^="/atlas"]')) {
    const url = new URL(link.href)
    url.searchParams.set('passage', reference)
    link.href = url.pathname + url.search
  }
}

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open))
  links.hidden = !open
}

menu.addEventListener('click', () => setMenu(links.hidden))
document.addEventListener('pointerdown', (event) => {
  if (!site.contains(event.target)) setMenu(false)
})
site.addEventListener('focusout', (event) => {
  if (!site.contains(event.relatedTarget)) setMenu(false)
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !links.hidden) {
    event.stopImmediatePropagation()
    setMenu(false)
    menu.focus()
  }
})
