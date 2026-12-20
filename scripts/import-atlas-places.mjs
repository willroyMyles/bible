/** Refresh the 3D atlas registry and join the source references to the local KJV.
 * Run with node scripts/import-atlas-places.mjs from the project root.
 * Responses are cached for resumable imports. Pass --refresh to fetch a new snapshot.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'

const cache = 'tmp/anselm'
const output = 'public/atlas-3d/data'
await mkdir(cache + '/places', { recursive: true })

async function get(path) {
  const file = cache + '/' + path
  if (!process.argv.includes('--refresh')) {
    try {
      return JSON.parse(await readFile(file, 'utf8'))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }
  await sleep(400)
  const response = await fetch('https://www.anselm-project.com/atlas/' + path, {
    signal: AbortSignal.timeout(20000),
  })
  if (!response.ok) throw new Error(path + ' returned ' + response.status)
  const data = await response.json()
  await writeFile(file, JSON.stringify(data))
  return data
}

const books = JSON.parse(await readFile('resources/bible/kjv.json', 'utf8'))
const kjv = new Map(books.map((book) => [book.name, book.chapters]))
kjv.set('Psalm', kjv.get('Psalms'))
kjv.set('Song', kjv.get('Song of Solomon'))
const { locations, journeys } = await get('locations')
const verses = {}
const places = []
for (const place of locations) {
  const { id, aliases, category, description, lat, lng, name, scripture_books, uncertain } = place
  if (!/^[a-z0-9_-]+$/.test(id) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('Invalid place ' + id)
  }
  const references = []
  if (place.appearance_count) {
    const detail = await get('places/' + id)
    for (const { book, chapter, verse } of detail.place.appearances) {
      // The source indexes psalm headings as verse zero. The KJV reader starts at verse one.
      if (book === 'Psalm' && verse === 0) {
        references.push('Psalm ' + chapter + ' (heading)')
        continue
      }
      const reference = (book === 'Song' ? 'Song of Solomon' : book) + ' ' + chapter + ':' + verse
      const text = kjv.get(book)?.[chapter - 1]?.[verse - 1]
      if (!text) throw new Error('Missing KJV verse ' + reference)
      verses[reference] = text
      references.push(reference)
    }
    if (references.length !== place.appearance_count)
      throw new Error('Incomplete references for ' + id)
  }
  places.push({
    id,
    aliases,
    category,
    description,
    lat,
    lng,
    name,
    scripture_books,
    uncertain,
    references,
  })
}
const ids = new Set(places.map((place) => place.id))
for (const journey of journeys) {
  if (!journey.ids.every((id) => ids.has(id))) throw new Error('Unknown stop in ' + journey.id)
}
await writeFile(output + '/verses.json', JSON.stringify(verses))
await writeFile(output + '/locations.json', JSON.stringify({ locations: places, journeys }))
console.log(
  places.length,
  'places,',
  journeys.length,
  'journeys and',
  Object.keys(verses).length,
  'KJV verses'
)
