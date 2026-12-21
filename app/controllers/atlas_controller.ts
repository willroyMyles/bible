import { mapPassage, mapProfile } from '#services/atlas_study'
import type { HttpContext } from '@adonisjs/core/http'
import { openBiblePlaces } from '../data/openbible_geocoding.js'
import {
  atlasContext,
  atlasEntities,
  atlasEvents,
  atlasJourneys,
  atlasKinds,
  atlasRelationships,
  atlasSources,
  atlasSummary,
  atlasStats,
  atlasVersion,
  findAtlasEntries,
  matchesContext,
} from '#services/study_atlas'

export default class AtlasController {
  async passage({ request, response }: HttpContext) {
    const data = mapPassage(request.input('ref'), request.input('translation'))
    return data ? response.ok(data) : response.notFound({ message: 'Unknown passage.' })
  }
  async profile({ params, response }: HttpContext) {
    const data = mapProfile(params.id)
    return data ? response.ok(data) : response.notFound({ message: 'Unknown place.' })
  }
  async index({ request, response, inertia }: HttpContext) {
    const rawContext = request.input('passage')
    const context = atlasContext(rawContext, request.input('translation'))
    if (rawContext !== undefined && !context)
      return response.badRequest({
        message: 'Use a valid KJV chapter or verse range for the study passage.',
      })
    const search =
      typeof request.input('search') === 'string'
        ? request.input('search').trim().slice(0, 200)
        : ''
    const kind = atlasKinds.includes(request.input('kind')) ? request.input('kind') : ''
    const view = ['entries', 'map', 'timeline'].includes(request.input('view'))
      ? request.input('view')
      : 'entries'
    const inPassage = request.input('scope') === 'passage' && !!context
    const matches = findAtlasEntries(search, kind, inPassage ? context : null)
    const perPage = 40
    const totalPages = Math.max(1, Math.ceil(matches.length / perPage))
    const page = Math.min(totalPages, Math.max(1, Math.trunc(Number(request.input('page'))) || 1))
    const entries = matches.slice((page - 1) * perPage, page * perPage).map(atlasSummary)
    const events =
      view === 'entries'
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
    return inertia.render('atlas', {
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
    })
  }
  async show({ params, request, response, inertia }: HttpContext) {
    const entry = atlasEntities.find((item) => item.id === params.id)
    if (!entry) return response.notFound({ message: 'That study entry could not be found.' })
    const context = atlasContext(request.input('passage'), request.input('translation'))
    if (request.input('passage') !== undefined && !context)
      return response.badRequest({
        message: 'Use a valid KJV chapter or verse range for the study passage.',
      })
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
    return inertia.render('atlas_entry', {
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
    })
  }
}
