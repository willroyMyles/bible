import { createAtlas } from '../../shared/atlas_index.js'
import { locations } from '../data/atlas_locations.js'
import {
  atlasEntities as curatedEntities,
  atlasEvents as curatedEvents,
  atlasJourneys,
  atlasRelationships as curatedRelationships,
  atlasSources as curatedSources,
  atlasVersion as curatedVersion,
} from '../data/study_atlas.js'
import { theographic, theographicSources } from '../data/theographic_atlas.js'
import { openBibleGeocodingSource, openBiblePlaces } from '../data/openbible_geocoding.js'
import { readChapter, readReference } from './bible_reader.js'
import type { AtlasEntity } from '../../shared/study_atlas.js'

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
export const atlasData = {
  atlasEntities,
  atlasRelationships,
  atlasEvents,
  atlasSources,
  atlasJourneys,
  atlasVersion,
  locations,
  openBiblePlaces,
}
export const {
  atlasStats,
  atlasKinds,
  atlasSummary,
  atlasContext,
  matchesContext,
  passageEntries,
  findAtlasEntries,
  atlasIndex,
  atlasDetail,
  mapPassage,
} = createAtlas(atlasData, { readChapter, readReference })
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
