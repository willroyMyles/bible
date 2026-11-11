import type { HttpContext } from '@adonisjs/core/http'
import {
  atlasContext,
  atlasEntities,
  atlasEvents,
  atlasJourneys,
  atlasKinds,
  atlasRelationships,
  atlasSources,
  atlasSummary,
  atlasVersion,
  findAtlasEntries,
  matchesContext,
} from '#services/study_atlas'

export default class AtlasController {
  async index({ request, response, inertia }: HttpContext) {
    const rawContext = request.input('passage')
    const context = atlasContext(rawContext)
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
    const entries = findAtlasEntries(search, kind, inPassage ? context : null).map(atlasSummary)
    return inertia.render('atlas', {
      entries,
      search,
      kind,
      kinds: atlasKinds,
      view,
      context,
      inPassage,
      version: atlasVersion,
      places:
        view === 'map'
          ? atlasEntities.filter(
              (entry) =>
                entry.kind === 'place' &&
                (!inPassage ||
                  matchesContext(entry.references, context) ||
                  atlasJourneys.some(
                    (journey) =>
                      matchesContext(journey.references, context) &&
                      journey.stops.includes(entry.id)
                  ))
            )
          : [],
      journeys:
        view === 'map'
          ? atlasJourneys.filter(
              (journey) => !inPassage || matchesContext(journey.references, context)
            )
          : [],
      events:
        view === 'timeline' || view === 'map'
          ? atlasEvents.filter((event) => !inPassage || matchesContext(event.references, context))
          : [],
      entities: view !== 'entries' ? atlasEntities.map(atlasSummary) : [],
      sources: atlasSources,
    })
  }
  async show({ params, request, response, inertia }: HttpContext) {
    const entry = atlasEntities.find((item) => item.id === params.id)
    if (!entry) return response.notFound({ message: 'That study entry could not be found.' })
    const context = atlasContext(request.input('passage'))
    if (request.input('passage') !== undefined && !context)
      return response.badRequest({
        message: 'Use a valid KJV chapter or verse range for the study passage.',
      })
    const relationships = atlasRelationships.filter(
      (relation) => relation.from === entry.id || relation.to === entry.id
    )
    const familyIds = new Set([entry.id])
    let expanded = true
    while (expanded) {
      expanded = false
      for (const relation of atlasRelationships.filter((item) => item.family)) {
        if (familyIds.has(relation.from) || familyIds.has(relation.to)) {
          const previous = familyIds.size
          familyIds.add(relation.from)
          familyIds.add(relation.to)
          expanded ||= previous !== familyIds.size
        }
      }
    }
    const family = atlasRelationships.filter(
      (relation) => relation.family && familyIds.has(relation.from) && familyIds.has(relation.to)
    )
    const events = atlasEvents.filter((event) => event.entities.includes(entry.id))
    return inertia.render('atlas_entry', {
      entry,
      context,
      relationships,
      family,
      events,
      sources: atlasSources,
      entities: atlasEntities.map(atlasSummary),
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
