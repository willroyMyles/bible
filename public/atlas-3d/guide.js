import { action, link, node, json, reader, analysis } from './study.js'

let references
export function guide(journey, stops, go, distance) {
  const panel = node('section', 'guide')
  const story = node('div', 'stop-story')
  story.setAttribute('aria-live', 'polite')
  const controls = node('div', 'study-actions')
  const play = action('Play journey', () => {
    if (playing) {
      pause()
      return
    }
    playing = true
    play.textContent = 'Pause'
    if (index === stops.length - 1) go(0)
    else schedule()
  })
  const voice = action('Listen', () => {
    if (utterance) {
      quiet()
      schedule()
    } else speak()
  })
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) voice.hidden = true
  controls.append(play, voice)
  panel.append(story, controls)
  let index = -1,
    playing = false,
    timer,
    utterance,
    spoken = '',
    version = 0
  function quiet() {
    if (utterance) {
      utterance.onend = utterance.onerror = null
      window.speechSynthesis.cancel()
      utterance = null
    }
    voice.textContent = 'Listen'
  }
  function speak() {
    if (!spoken) return
    quiet()
    utterance = new SpeechSynthesisUtterance(spoken)
    utterance.lang = 'en-US'
    voice.textContent = 'Stop audio'
    utterance.onend = () => {
      quiet()
      schedule()
    }
    utterance.onerror = () => {
      quiet()
      voice.textContent = 'Retry audio'
      schedule()
    }
    window.speechSynthesis.speak(utterance)
  }
  function pause() {
    clearTimeout(timer)
    quiet()
    playing = false
    play.textContent = 'Play journey'
  }
  function schedule() {
    clearTimeout(timer)
    if (!playing) return
    if (index === stops.length - 1) {
      pause()
      return
    }
    timer = setTimeout(() => {
      if (!panel.isConnected || document.hidden) pause()
      else if (!utterance) go(index + 1)
    }, 8500)
  }
  async function update(i) {
    const request = ++version
    index = i
    clearTimeout(timer)
    quiet()
    spoken = ''
    voice.disabled = true
    panel.hidden = i < 0
    if (i < 0) {
      pause()
      return
    }
    const p = stops[i]
    const km = stops.slice(1, i + 1).reduce((sum, b, k) => sum + distance(stops[k], b), 0)
    const caption = node(
      'p',
      'stop-summary',
      Math.round(km) + ' km so far · straight lines' + (p.uncertain ? ' · Proposed site' : '')
    )
    const body = node('div', '', 'Loading Scripture…')
    story.replaceChildren(caption, body)
    try {
      if (!journey.stops) references ??= await json('data/stops.json')
      const ref = journey.stops?.[i].ref ?? references[journey.id][i]
      const { verses } = await json('/bible/reference?reference=' + encodeURIComponent(ref))
      if (request !== version) return
      const text = verses[Number(ref.split(':')[1]) - 1]
      spoken = (journey.stops?.[i].label ?? p.name) + '. ' + ref + '. ' + text
      voice.disabled = false
      body.replaceChildren(
        link(ref + ' · KJV', reader(ref)),
        node('p', 'study-text', text),
        analysis(ref)
      )
    } catch {
      if (request !== version) return
      body.replaceChildren(action('Retry Scripture', () => update(i)))
    }
    schedule()
  }
  function dispose() {
    version++
    pause()
  }
  return { panel, update, dispose }
}

export function elevation(stops, total, dist, height) {
  const box = node('section', 'elevation')
  const samples = []
  let traveled = 0
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1],
      b = stops[i],
      km = dist(a, b)
    const n = Math.max(2, Math.min(150, Math.ceil(km)))
    for (let j = i === 1 ? 0 : 1; j <= n; j++) {
      const t = j / n
      samples.push([
        traveled + t * km,
        Math.round(1000 * height(a.lng + (b.lng - a.lng) * t, a.lat + (b.lat - a.lat) * t)),
      ])
    }
    traveled += km
  }
  const heights = samples.map((s) => s[1])
  const min = Math.min(...heights),
    max = Math.max(...heights)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 320 76')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute(
    'd',
    'M0 76 ' +
      samples
        .map(
          ([x, y]) =>
            'L' +
            ((x / Math.max(0.001, total)) * 320).toFixed(1) +
            ' ' +
            (70 - ((y - min) / Math.max(1, max - min)) * 64).toFixed(1)
        )
        .join(' ') +
      ' L320 76Z'
  )
  svg.append(path)
  box.append(
    node('b', '', 'Terrain · ' + min + ' to ' + max + ' m'),
    svg,
    node(
      'p',
      '',
      'About ' +
        (total / 4).toFixed(1) +
        ' walking hours at 4 km/h. Straight-line estimate only. Terrain samples are approximate and may cross water.'
    )
  )
  return box
}
