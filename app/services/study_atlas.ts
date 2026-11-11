import {
  atlasEntities,
  atlasEvents,
  atlasJourneys,
  atlasRelationships,
  atlasSources,
  atlasVersion,
} from '../data/study_atlas.js'
import { readChapter, readReference } from '#services/bible_reader'
import type { AtlasContext, AtlasEntity } from '../../shared/study_atlas.js'

export { atlasEntities, atlasEvents, atlasJourneys, atlasRelationships, atlasSources, atlasVersion }
export const atlasKinds = [...new Set(atlasEntities.map((entry) => entry.kind))]
export function atlasSummary({ id, name, qualifier, kind, summary }: AtlasEntity) {
  return { id, name, qualifier, kind, summary }
}
export function atlasContext(input: unknown): AtlasContext {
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
export function matchesContext(references: string[], context: AtlasContext) {
  if (!context) return true
  return references.some((reference) => {
    const passage = readReference(reference)
    return (
      passage &&
      passage.selectedBook.id === context.book &&
      passage.chapter === context.chapter &&
      passage.verse <= context.endVerse &&
      passage.endVerse >= context.verse
    )
  })
}
export function passageEntries(book: string, chapter: number) {
  const passage = readChapter(book, String(chapter))
  if (!passage) return []
  const context = atlasContext(`${passage.selectedBook.name} ${chapter}`)
  return atlasEntities
    .filter((entry) => matchesContext(entry.references, context))
    .map(atlasSummary)
}
export function findAtlasEntries(search: string, kind: string, context: AtlasContext = null) {
  const query = search.toLocaleLowerCase()
  return atlasEntities
    .filter(
      (entry) =>
        (!kind || entry.kind === kind) &&
        matchesContext(entry.references, context) &&
        `${entry.name} ${entry.qualifier} ${entry.aliases.map((alias) => alias.name).join(' ')} ${entry.summary} ${entry.article.join(' ')}`
          .toLocaleLowerCase()
          .includes(query)
    )
    .sort((a, b) => a.name.localeCompare(b.name) || a.qualifier.localeCompare(b.qualifier))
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
    checkReferences(entry.id, entry.references)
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
    checkReferences(relation.label, relation.references)
    if (relation.certainty === 'qualified' && !relation.note)
      errors.push(`${relation.label}: missing qualification`)
  }
  for (const event of atlasEvents) {
    checkReferences(event.id, event.references)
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
