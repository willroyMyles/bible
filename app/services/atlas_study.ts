import { locations, type Site } from '../data/atlas_locations.js'
import { atlasContext, atlasEntities, atlasEvents } from '#services/study_atlas'
import { readChapter, readReference } from '#services/bible_reader'
import { openBiblePlaces } from '../data/openbible_geocoding.js'
import { candidateLabel } from '../../shared/openbible_geocoding.js'
import { strongChapter, strongEntry } from '#services/strongs'
import { isTranslation } from '../../shared/reader_study.js'

const verseIndex = new Map<string, string[]>()
for (const site of locations) {
  for (const ref of new Set(site.references)) {
    if (!verseIndex.has(ref)) verseIndex.set(ref, [])
    verseIndex.get(ref)!.push(site.id)
  }
}
const profiles = new Map<string, ReturnType<typeof buildProfile>>()

export function mapPassage(input: unknown, translation: unknown) {
  const context = atlasContext(input)
  if (!context) return null
  const chapter = readChapter(context.book, String(context.chapter))!
  const href = new URL(context.href, 'http://local')
  if (isTranslation(translation)) href.searchParams.set('translation', translation)
  const prefix =
    chapter.selectedBook.name.replace(/^Psalms$/, 'Psalm') + ' ' + context.chapter + ':'
  const verses = chapter.verses.slice(context.verse - 1, context.endVerse).map((text, index) => {
    const number = context.verse + index
    const places = verseIndex.get(prefix + number) ?? []
    return { number, text, places }
  })
  return { ...context, href: href.pathname + href.search + href.hash, verses }
}

// Join only unambiguous nearby names. The two gazetteers have independent IDs.
function buildProfile(site: Site) {
  const name = site.name.replace(/ \(.+\)$/, '').toLowerCase()
  const matches = atlasEntities.filter((e) => {
    const point = e.location?.coordinates
    return (
      e.kind === 'place' &&
      e.name.toLowerCase() === name &&
      point &&
      Math.hypot(point[0] - site.lat, point[1] - site.lng) < 0.18
    )
  })
  const entry = matches.length === 1 ? matches[0] : undefined
  const events = entry ? atlasEvents.filter((e) => e.entities.includes(entry.id)) : []
  const participants = new Set(events.flatMap((e) => e.entities))
  const people = atlasEntities
    .filter((e) => e.kind === 'person' && participants.has(e.id))
    .map(({ name: label, id }) => ({ name: label, id }))
  const words = new Map<
    string,
    { id: string; lemma: string; language: string; transliteration: string }
  >()
  const names = new Set([name, ...site.aliases.map((a) => a.toLowerCase())])
  const chapters = new Map<string, ReturnType<typeof strongChapter>>()
  for (const reference of site.references) {
    const selection = readReference(reference)
    if (!selection) continue
    const key = selection.selectedBook.id + ':' + selection.chapter
    if (!chapters.has(key))
      chapters.set(key, strongChapter(selection.selectedBook.id, selection.chapter))
    for (const word of chapters.get(key)![selection.verse]?.words ?? []) {
      for (const id of word.ids) {
        if (words.has(id)) continue
        const term = strongEntry(id)
        if (
          term &&
          term.renderings
            .toLowerCase()
            .split(/[,;.]/)
            .some((s) => names.has(s.trim()))
        ) {
          words.set(id, {
            id,
            lemma: term.lemma,
            language: term.language,
            transliteration: term.transliteration,
          })
        }
      }
    }
  }
  const sites = openBiblePlaces.filter(
    (p) => p.name.toLowerCase() === name && p.references.some((r) => site.references.includes(r))
  )
  const identity = sites.length === 1 ? sites[0] : undefined
  const candidate = identity?.candidates.find(
    (c) => Math.hypot(c.coordinates[0] - site.lat, c.coordinates[1] - site.lng) < 0.08
  )
  const identification =
    candidate && identity
      ? {
          modernName: candidate.modernName,
          confidence: candidateLabel(candidate),
          url: identity.url,
        }
      : null
  return {
    identification,
    entry: entry?.id,
    people,
    events: events.map(({ title, references }) => ({ title, reference: references[0] })),
    words: [...words.values()],
  }
}

export function mapProfile(id: string) {
  const site = locations.find((p) => p.id === id)
  if (!site) {
    // A coordinate-bearing dictionary entry may have no pin in the 3D registry.
    const entry = atlasEntities.find((e) => e.kind === 'place' && 'study-' + e.id === id)
    const point = entry?.location?.coordinates
    if (!point) return null
    return {
      entry: entry.id,
      identification: null,
      words: [],
      people: [],
      events: [],
      site: {
        id,
        name: entry.name,
        lat: point[0],
        lng: point[1],
        category: 'Place',
        description: entry.location!.note,
        aliases: entry.alternateNames ?? [],
        references: [],
        uncertain: true,
      },
    }
  }
  if (!profiles.has(id)) profiles.set(id, buildProfile(site))
  return profiles.get(id)
}
