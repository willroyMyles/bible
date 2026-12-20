const menu = document.querySelector('#menu')
const links = document.querySelector('#links')
const site = document.querySelector('.site')
const reference = new URLSearchParams(location.search).get('ref')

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
