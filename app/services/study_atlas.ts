import { mapPlaceId } from '../data/atlas_locations.js'
import { isTranslation } from '../../shared/reader_study.js'
import {
  atlasEntities as curatedEntities,
  atlasEvents as curatedEvents,
  atlasJourneys,
  atlasRelationships as curatedRelationships,
  atlasSources as curatedSources,
  atlasVersion as curatedVersion,
} from '../data/study_atlas.js'
import { theographic, theographicSources } from '../data/theographic_atlas.js'
import { openBibleGeocodingSource } from '../data/openbible_geocoding.js'
import { readChapter, readReference } from '#services/bible_reader'
import type { AtlasContext, AtlasEntity, ReaderAtlasEntry } from '../../shared/study_atlas.js'

const importedById = new Map(theographic.entities.map((entry) => [entry.id, entry]))
const curatedIds = new Set(curatedEntities.map((entry) => entry.id))
export const atlasEntities: AtlasEntity[] = [
  ...curatedEntities.map((entry) => {
    const imported = importedById.get(entry.id)
    return imported
      ? {
          ...imported,
          ...entry,
          references: [...new Set([...entry.references, ...imported.references])],
          sources: [...new Set([...entry.sources, ...imported.sources])],
        }
      : entry
  }),
  ...theographic.entities.filter((entry) => !curatedIds.has(entry.id)),
]
// Editorial relationships take precedence, including Joseph's non-biological household role.
export const atlasRelationships = [
  ...curatedRelationships,
  ...theographic.relationships.filter(
    (relation) =>
      !curatedRelationships.some(
        (curated) =>
          (curated.from === relation.from && curated.to === relation.to) ||
          (curated.from === relation.to && curated.to === relation.from)
      )
  ),
]
export const atlasEvents = [...curatedEvents, ...theographic.events]
export const atlasSources = [...curatedSources, ...theographicSources, openBibleGeocodingSource]
export const atlasVersion = `${curatedVersion} + Theographic 8100f4704f12`
export { atlasJourneys }
export const atlasStats = {
  entries: atlasEntities.length,
  people: atlasEntities.filter((entry) => entry.kind === 'person').length,
  places: atlasEntities.filter((entry) => entry.kind === 'place').length,
  events: atlasEvents.length,
}
export const atlasKinds = [...new Set(atlasEntities.map((entry) => entry.kind))]
export function atlasSummary({ id, name, qualifier, kind, summary }: AtlasEntity) {
  return { id, name, qualifier, kind, summary }
}
export function atlasContext(input: unknown, translation?: unknown): AtlasContext {
  if (isTranslation(translation)) {
    const context = atlasContext(input)
    if (!context) return null
    const url = new URL(context.href, 'http://local')
    url.searchParams.set('translation', translation)
    return { ...context, translation, href: url.pathname + url.search + url.hash }
  }
  if (typeof input !== 'string' || input.length > 100) return null
  const selected = readReference(input)
  if (selected) {
    const reference = `${selected.selectedBook.name} ${selected.chapter}:${selected.verse}${selected.endVerse !== selected.verse ? `-${selected.endVerse}` : ''}`
    return {
      label: reference,
      reference,
      href: `/bible?reference=${encodeURIComponent(reference)}#verse-${selected.verse}`,
      book: selected.selectedBook.id,
      chapter: selected.chapter,
      verse: selected.verse,
      endVerse: selected.endVerse,
    }
  }
  const match = input.trim().match(/^(.+?)\s+([1-9]\d*)$/)
  if (!match) return null
  const chapter = readReference(`${input.trim()}:1`)
  if (!chapter) return null
  const label = `${chapter.selectedBook.name} ${chapter.chapter}`
  return {
    label,
    reference: label,
    href: `/bible?book=${chapter.selectedBook.id}&chapter=${chapter.chapter}`,
    book: chapter.selectedBook.id,
    chapter: chapter.chapter,
    verse: 1,
    endVerse: chapter.verses.length,
  }
}
const referenceCache = new Map<
  string,
  { book: string; chapter: number; verse: number; endVerse: number } | null
>()
function referencePosition(reference: string) {
  if (!referenceCache.has(reference)) {
    const passage = readReference(reference)
    referenceCache.set(
      reference,
      passage
        ? {
            book: passage.selectedBook.id,
            chapter: passage.chapter,
            verse: passage.verse,
            endVerse: passage.endVerse,
          }
        : null
    )
  }
  return referenceCache.get(reference)
}
export function matchesContext(references: string[], context: AtlasContext) {
  if (!context) return true
  return references.some((reference) => {
    const passage = referencePosition(reference)
    return (
      passage &&
      passage.book === context.book &&
      passage.chapter === context.chapter &&
      passage.verse <= context.endVerse &&
      passage.endVerse >= context.verse
    )
  })
}
export function passageEntries(book: string, chapter: number): ReaderAtlasEntry[] {
  const passage = readChapter(book, String(chapter))
  if (!passage) return []
  const context = atlasContext(`${passage.selectedBook.name} ${chapter}`)
  return atlasEntities
    .filter((entry) => matchesContext(entry.references, context))
    .map((entry) => {
      const references = entry.references.filter((reference) =>
        matchesContext([reference], context)
      )
      return {
        ...atlasSummary(entry),
        terms: [
          ...new Set([
            entry.name.replace(/\s*\([^)]*\)/g, '').trim(),
            ...entry.aliases.map((alias) => alias.name),
            ...(entry.alternateNames ?? []),
          ]),
        ].filter(Boolean),
        verses: [
          ...new Set(
            references.flatMap((reference) => {
              const position = referencePosition(reference)!
              return Array.from(
                { length: position.endVerse - position.verse + 1 },
                (_, i) => position.verse + i
              )
            })
          ),
        ],
        article: entry.article,
        dictionary: entry.dictionary,
        location: entry.location,
        mapPlaceId: mapPlaceId(entry, references),
        warnings: entry.warnings,
        references,
        sources: atlasSources.filter((source) => entry.sources.includes(source.id)),
      }
    })
}
const searchText = new Map(
  atlasEntities.map((entry) => [
    entry.id,
    `${entry.name} ${entry.qualifier} ${entry.aliases.map((alias) => alias.name).join(' ')} ${(entry.alternateNames ?? []).join(' ')} ${(entry.groups ?? []).join(' ')} ${entry.summary} ${entry.article.join(' ')} ${(entry.dictionary ?? []).join(' ')}`.toLocaleLowerCase(),
  ])
)
export function findAtlasEntries(search: string, kind: string, context: AtlasContext = null) {
  const query = search.trim().toLocaleLowerCase()
  const rank = (entry: AtlasEntity) =>
    entry.name.toLocaleLowerCase() === query ||
    entry.aliases.some((alias) => alias.name.toLocaleLowerCase() === query)
      ? 0
      : entry.name.toLocaleLowerCase().startsWith(query)
        ? 1
        : 2
  return atlasEntities
    .filter(
      (entry) =>
        (!kind || entry.kind === kind) &&
        matchesContext(entry.references, context) &&
        searchText.get(entry.id)!.includes(query)
    )
    .sort(
      (a, b) =>
        rank(a) - rank(b) || a.name.localeCompare(b.name) || a.qualifier.localeCompare(b.qualifier)
    )
}
// Run in data-integrity tests before shipping an edited catalog. No provider-specific
// names or verse ordinals are used to infer identities or cross-edition alignment.
export function validateAtlas() {
  const errors: string[] = []
  const ids = new Set(atlasEntities.map((entry) => entry.id))
  const sources = new Set(atlasSources.map((source) => source.id))
  if (ids.size !== atlasEntities.length) errors.push('Duplicate entity ID')
  const checkReferences = (owner: string, refs: string[]) => {
    if (!refs.length) errors.push(`${owner}: missing passage evidence`)
    for (const ref of refs)
      if (!readReference(ref)) errors.push(`${owner}: invalid reference ${ref}`)
  }
  const checkSources = (owner: string, values: string[]) => {
    for (const source of values)
      if (!sources.has(source)) errors.push(`${owner}: unknown source ${source}`)
  }
  const checkEntities = (owner: string, values: string[]) => {
    for (const id of values) if (!ids.has(id)) errors.push(`${owner}: missing entity ${id}`)
  }
  for (const entry of atlasEntities) {
    if (entry.references.length || !entry.sourceRecord) checkReferences(entry.id, entry.references)
    checkSources(entry.id, entry.sources)
    for (const alias of entry.aliases) checkReferences(entry.id, [alias.reference])
    const point = entry.location?.coordinates
    if (
      point &&
      (!point.every(Number.isFinite) ||
        Math.abs(point[0]) > 90 ||
        Math.abs(point[1]) > 180 ||
        !entry.location?.source)
    )
      errors.push(`${entry.id}: invalid or unsourced coordinates`)
    if (entry.location?.confidence === 'disputed' && point)
      errors.push(`${entry.id}: disputed point must remain unplotted`)
  }
  for (const relation of atlasRelationships) {
    checkEntities(relation.label, [relation.from, relation.to])
    if (relation.references.length || !relation.sources?.includes('theographic'))
      checkReferences(relation.label, relation.references)
    checkSources(relation.label, relation.sources ?? [])
    if (relation.certainty === 'qualified' && !relation.note)
      errors.push(`${relation.label}: missing qualification`)
  }
  for (const event of atlasEvents) {
    if (event.references.length || !event.sourceRecord) checkReferences(event.id, event.references)
    checkEntities(event.id, event.entities)
    checkSources(event.id, event.sources)
    if (!event.date) errors.push(`${event.id}: missing date explanation`)
  }
  for (const journey of atlasJourneys) {
    checkEntities(journey.id, journey.stops)
    checkReferences(journey.id, journey.references)
    if (
      journey.stops.some(
        (id) => !atlasEntities.find((entry) => entry.id === id)?.location?.coordinates
      )
    )
      errors.push(`${journey.id}: unlocated stop`)
  }
  return errors
}
