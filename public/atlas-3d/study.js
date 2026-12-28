export function node(tag, cls, text) {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (text != null) n.textContent = text
  return n
}
export function action(text, run, cls = 'study-action') {
  const b = node('button', cls, text)
  b.type = 'button'
  b.onclick = run
  return b
}
export function link(label, href, cls = 'study-link') {
  const a = node('a', cls, label)
  a.href = href
  return a
}
export function disclosure(title) {
  const d = node('details', 'study-more')
  d.append(node('summary', '', title))
  return d
}
export async function json(url) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Unable to load study material')
  return response.json()
}
export function reader(ref) {
  return (
    '/bible?reference=' + encodeURIComponent(ref) + '&translation=kjv#verse-' + ref.split(':')[1]
  )
}
export function analysis(ref) {
  const detail = disclosure('Passage analysis · ' + ref)
  detail.ontoggle = async () => {
    if (!detail.open || detail.dataset.loaded) return
    detail.dataset.loaded = 'true'
    const body = node('div', 'study-text', 'Loading commentary…')
    detail.append(body)
    try {
      const { book, chapter, verse, endVerse } = await json(
        '/atlas/map/passage?ref=' + encodeURIComponent(ref)
      )
      const data = await json(
        '/bible/analysis?' + new URLSearchParams({ book, chapter, start: verse, end: endVerse })
      )
      body.replaceChildren(node('p', '', data.setting?.where || data.bookContext.where))
      for (const note of data.notes) {
        body.append(
          link(
            (note.source === 'henry' ? 'Matthew Henry' : 'Editorial note') +
              ' · vv. ' +
              note.start +
              '–' +
              note.end,
            note.sourceUrl || reader(ref)
          )
        )
        for (const text of note.paragraphs) body.append(node('p', '', text))
      }
    } catch {
      body.replaceChildren(
        action('Retry commentary', () => {
          body.remove()
          delete detail.dataset.loaded
          detail.ontoggle()
        })
      )
    }
  }
  return detail
}

function verseLine(verse, byId, choose) {
  const line = node('p', 'verse-line')
  const names = new Map()
  for (const id of verse.places) {
    const place = byId[id]
    if (!place) continue
    for (const name of [
      place.name.replace(/ \(.+\)$/, ''),
      ...place.aliases,
      ...(id === 'judea' ? ['Judaea'] : []),
    ]) {
      if (name) names.set(name.toLowerCase(), place)
    }
  }
  if (!names.size) {
    line.textContent = verse.text
    return line
  }
  const alternatives = [...names.keys()]
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  for (const part of verse.text.split(new RegExp('\\b(' + alternatives.join('|') + ')\\b', 'gi'))) {
    const p = names.get(part.toLowerCase())
    if (p) line.append(action(part, () => choose(p), 'verse-place'))
    else line.append(part.replace(/^([;:,.!?])/, '\u2060$1'))
  }
  return line
}

export function passageCard(data, byId, choose, exit, refit) {
  const box = document.getElementById('passage')
  const places = [...new Set(data.verses.flatMap((v) => v.places))]
    .map((id) => byId[id])
    .filter(Boolean)
  const preview = data.verses.find((v) => v.places.length) || data.verses[0]
  const contents = node('div', 'passage-content')
  const title = node('div', 'passage-title')
  const more = action(
    'Show passage',
    () => expand(!box.classList.contains('expanded')),
    'passage-expand'
  )
  function expand(on) {
    box.classList.toggle('expanded', on)
    more.setAttribute('aria-expanded', String(on))
    more.textContent = on ? 'Collapse' : 'Show passage'
    contents.scrollTop = 0
  }
  expand(false)
  title.append(node('h2', '', data.reference.replace('-', '–')), more)
  const label = node('div', 'passage-label', 'Passage map · KJV')
  const excerpt = verseLine(preview, byId, choose)
  excerpt.prepend(node('sup', '', String(preview.number) + ' '))
  const whole = node('div', 'whole')
  const links = node('div', 'place-links')
  for (const p of places) links.append(action(p.name, () => choose(p)))
  whole.append(links)
  for (const verse of data.verses) {
    const p = verseLine(verse, byId, choose)
    p.prepend(node('sup', '', String(verse.number) + ' '))
    whole.append(p)
  }
  whole.append(analysis(data.reference))
  if (!places.length)
    contents.append(
      node('div', 'empty-map', 'No sites indexed for this passage. Showing the wider map.')
    )
  contents.append(excerpt, whole)
  const foot = node('div', 'study-actions')
  foot.append(link('Read passage', data.href, 'primary'), action('Explore all places', exit))
  const grip = action('', () => expand(!box.classList.contains('expanded')), 'grip')
  grip.setAttribute('aria-label', 'Resize passage')
  drag(grip, (dy) => expand(dy < 0))
  box.replaceChildren(grip, label, title, contents, foot)
  box.hidden = false
  document.getElementById('reader').href = data.href
  const back = document.getElementById('resume')
  back.hidden = false
  back.textContent = 'Map ' + data.reference
  back.onclick = () => {
    document.getElementById('menu').click()
    refit()
  }
  return places
}

export function drag(handle, resize) {
  let start,
    dragged = false
  handle.onpointerdown = (e) => {
    dragged = false
    handle.setPointerCapture(e.pointerId)
    start = e.clientY
  }
  handle.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail) {
        dragged = false
        e.stopImmediatePropagation()
      }
    },
    { capture: true }
  )
  handle.onpointerup = (e) => {
    const dy = e.clientY - start
    if (Math.abs(dy) > 22) {
      resize(dy)
      dragged = true
    }
  }
}
let storageKey = 'bible.atlas.places.v1'
try {
  const owner = localStorage.getItem('bible.shared-device.owner')
  if (owner) {
    let id
    if (navigator.onLine) {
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
    if (String(id) !== owner) storageKey = 'isolated:' + (id ?? 'guest') + ':' + storageKey
  }
  window.addEventListener('storage', (event) => {
    if (event.key?.startsWith('bible.shared-device.')) location.reload()
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && owner) location.reload()
  })
} catch {}
function saved() {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || '{}') || {}
  } catch {
    return {}
  }
}
export function savedPlaces(places, pick) {
  const data = saved()
  const list = places.filter((p) => data[p.id])
  if (!list.length) return null
  const group = disclosure('Saved places · ' + list.length)
  for (const p of list)
    group.append(action((data[p.id].marked ? '★ ' : '') + p.name, () => pick(p), 'lrow'))
  return group
}
export function journal(place) {
  const group = disclosure('Bookmark & personal note')
  const previous = saved()[place.id]
  const note = node('textarea')
  note.placeholder = 'What did you learn here?'
  note.setAttribute('aria-label', 'Personal note for ' + place.name)
  note.value = previous?.text || ''
  const status = node('small', '', 'Saved on this device only.')
  status.setAttribute('role', 'status')
  let marked = !!previous?.marked
  const mark = action('', () => {
    marked = !marked
    save()
  })
  function save() {
    const data = saved()
    if (note.value || marked) data[place.id] = { text: note.value, marked }
    else delete data[place.id]
    try {
      localStorage.setItem(storageKey, JSON.stringify(data))
      status.textContent = 'Saved on this device only.'
    } catch {
      status.textContent = 'Storage unavailable. Changes could not be saved.'
    }
    update()
  }
  function update() {
    mark.textContent = marked ? 'Remove bookmark' : 'Bookmark place'
    mark.setAttribute('aria-pressed', String(marked))
  }
  update()
  note.oninput = save
  group.append(mark, note, status)
  return group
}
export function profile(place, ref, passage) {
  const box = node('div', 'study-profile')
  async function load() {
    box.textContent = 'Loading study links…'
    try {
      const data = await json('/atlas/map/place/' + encodeURIComponent(place.id))
      box.replaceChildren()
      const query = passage ? '?passage=' + encodeURIComponent(passage) : ''
      if (data.identification) {
        const { modernName, confidence, url } = data.identification
        box.append(link(modernName + ' · ' + confidence + ' · OpenBible ↗', url))
      }
      if (data.entry) box.append(link('Open dictionary entry →', '/atlas/' + data.entry + query))
      if (data.words.length) {
        const d = disclosure('Original names · Strong’s')
        for (const word of data.words)
          d.append(
            link(
              [word.language, word.lemma, word.transliteration, word.id]
                .filter(Boolean)
                .join(' · '),
              '/concordance?id=' + word.id
            )
          )
        box.append(d)
      }
      if (data.events.length) {
        const d = disclosure('Related events · ' + data.events.length)
        for (const event of data.events)
          d.append(link(event.title + ' · ' + event.reference, reader(event.reference)))
        box.append(d)
      }
      if (data.people.length) {
        const d = disclosure('People in these events · ' + data.people.length)
        for (const person of data.people) d.append(link(person.name, '/atlas/' + person.id + query))
        box.append(d)
      }
    } catch {
      box.replaceChildren(action('Retry study links', load))
    }
  }
  load()
  const group = node('section', 'study-group')
  group.append(box)
  if (ref) group.append(analysis(ref))
  group.append(journal(place))
  return group
}
