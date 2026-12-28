import { isTranslation } from './reader_study.js'
import type {
  AtlasContext,
  AtlasEntity,
  ReaderAtlasEntry,
  AtlasRelationship,
  AtlasEvent,
  AtlasSource,
  AtlasJourney,
} from './study_atlas.js'
import type { ScriptureReader } from './scripture_reader.js'
import type { OpenBiblePlace } from './openbible_geocoding.js'
import type { Site } from '../app/data/atlas_locations.js'

export type AtlasData = {
  atlasEntities: AtlasEntity[]
  atlasRelationships: AtlasRelationship[]
  atlasEvents: AtlasEvent[]
  atlasSources: AtlasSource[]
  atlasJourneys: AtlasJourney[]
  atlasVersion: string
  locations: Site[]
  openBiblePlaces: OpenBiblePlace[]
}
export function createAtlas(
  data: AtlasData,
  { readChapter, readReference }: Pick<ScriptureReader, 'readChapter' | 'readReference'>
) {
  const {
    atlasEntities,
    atlasRelationships,
    atlasEvents,
    atlasSources,
    atlasJourneys,
    atlasVersion,
    locations,
    openBiblePlaces,
  } = data
  // The study dictionary and the 3D atlas use different identifiers. References
  // distinguish places with the same name, including regions with different centers.
  function mapPlaceId(entry: AtlasEntity, references: string[]) {
    if (entry.kind !== 'place') return
    const name = entry.name.replace(/ \(.+\)$/, '').toLowerCase()
    const sites = locations.filter((site) =>
      [site.name, ...site.aliases].some(
        (alias) => alias.replace(/ \(.+\)$/, '').toLowerCase() === name
      )
    )
    const cited = sites.filter((site) =>
      references.some((ref) => site.references.includes(ref.replace(/^Psalms /, 'Psalm ')))
    )
    if (cited.length === 1) return cited[0].id
    const point = entry.location?.coordinates
    if (!point) return
    const nearby = sites.filter(
      (site) => Math.hypot(site.lat - point[0], site.lng - point[1]) < 0.18
    )
    return nearby.length === 1 ? nearby[0].id : 'study-' + entry.id
  }
  const atlasStats = {
    entries: atlasEntities.length,
    people: atlasEntities.filter((entry) => entry.kind === 'person').length,
    places: atlasEntities.filter((entry) => entry.kind === 'place').length,
    events: atlasEvents.length,
  }
  const atlasKinds = [...new Set(atlasEntities.map((entry) => entry.kind))]
  function atlasSummary({ id, name, qualifier, kind, summary }: AtlasEntity) {
    return { id, name, qualifier, kind, summary }
  }
  function atlasContext(input: unknown, translation?: unknown): AtlasContext {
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
  function matchesContext(references: string[], context: AtlasContext) {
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
  function passageEntries(book: string, chapter: number): ReaderAtlasEntry[] {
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
  function findAtlasEntries(search: string, kind: string, context: AtlasContext = null) {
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
          rank(a) - rank(b) ||
          a.name.localeCompare(b.name) ||
          a.qualifier.localeCompare(b.qualifier)
      )
  }
  const verseIndex = new Map<string, string[]>()
  for (const site of locations) {
    for (const ref of new Set(site.references)) {
      if (!verseIndex.has(ref)) verseIndex.set(ref, [])
      verseIndex.get(ref)!.push(site.id)
    }
  }
  function mapPassage(input: unknown, translation: unknown) {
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

  function atlasIndex(input: (key: string) => string | undefined, context: AtlasContext) {
    const search = (input('search') ?? '').trim().slice(0, 200)
    const kind = atlasKinds.find((k) => k === input('kind')) ?? ''
    const view = ['map', 'timeline', 'lifespans'].find((v) => v === input('view')) ?? 'entries'
    const inPassage = input('scope') === 'passage' && !!context
    const matches = findAtlasEntries(search, kind, inPassage ? context : null)
    const perPage = 40
    const totalPages = Math.max(1, Math.ceil(matches.length / perPage))
    const page = Math.min(totalPages, Math.max(1, Math.trunc(Number(input('page'))) || 1))
    const entries = matches.slice((page - 1) * perPage, page * perPage).map(atlasSummary)
    const events =
      view === 'entries' || view === 'lifespans'
        ? []
        : atlasEvents.filter((event) => !inPassage || matchesContext(event.references, context))
    const journeys =
      view === 'map'
        ? atlasJourneys.filter(
            (journey) => !inPassage || matchesContext(journey.references, context)
          )
        : []
    const relatedIds = new Set([
      ...events.flatMap((event) => event.entities),
      ...journeys.flatMap((journey) => journey.stops),
    ])
    const matchingIds = new Set(matches.map((entry) => entry.id))
    return {
      entries,
      pagination: { page, perPage, total: matches.length, totalPages },
      stats: atlasStats,
      search,
      kind,
      kinds: atlasKinds,
      view,
      context,
      inPassage,
      version: atlasVersion,
      openBiblePlaces:
        view === 'map'
          ? openBiblePlaces.filter(
              (place) =>
                (!search ||
                  [place.name, ...place.aliases].some((name) =>
                    name.toLocaleLowerCase().includes(search.toLocaleLowerCase())
                  )) &&
                (!inPassage || matchesContext(place.references, context))
            )
          : [],
      places:
        view === 'map'
          ? atlasEntities
              .filter(
                (entry) =>
                  entry.kind === 'place' &&
                  (!search || matchingIds.has(entry.id)) &&
                  (!inPassage ||
                    matchesContext(entry.references, context) ||
                    atlasJourneys.some(
                      (journey) =>
                        matchesContext(journey.references, context) &&
                        journey.stops.includes(entry.id)
                    ))
              )
              .map((entry) => ({
                ...atlasSummary(entry),
                aliases: [],
                article: [],
                references: entry.references.slice(0, 6),
                sources: entry.sources,
                location: entry.location,
              }))
          : [],
      journeys,
      events,
      entities: atlasEntities.filter((entry) => relatedIds.has(entry.id)).map(atlasSummary),
      sources: atlasSources,
    }
  }

  function atlasDetail(entry: AtlasEntity, context: AtlasContext) {
    const relationships = atlasRelationships.filter(
      (relation) => relation.from === entry.id || relation.to === entry.id
    )
    // Show the immediate family. Walking an entire connected genealogy can include thousands
    // of ancestors and descendants and makes an individual entry unusable.
    const family = relationships.filter((relation) => relation.family)
    const events = atlasEvents.filter((event) => event.entities.includes(entry.id))
    const relatedIds = new Set([
      entry.id,
      ...relationships.flatMap((relation) => [relation.from, relation.to]),
      ...events.flatMap((event) => event.entities),
    ])
    return {
      entry,
      context,
      relationships,
      family,
      events,
      sources: atlasSources,
      entities: atlasEntities.filter((item) => relatedIds.has(item.id)).map(atlasSummary),
      sameName: atlasEntities
        .filter(
          (item) =>
            item.id !== entry.id &&
            (item.name === entry.name ||
              item.aliases.some((alias) => alias.name === entry.name) ||
              entry.aliases.some((alias) => alias.name === item.name))
        )
        .map(atlasSummary),
    }
  }

  return {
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
    atlasEntities,
  }
}
