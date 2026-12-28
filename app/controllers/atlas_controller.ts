import { mapPassage, mapProfile } from '#services/atlas_study'
import type { HttpContext } from '@adonisjs/core/http'
import { atlasContext, atlasEntities, atlasIndex, atlasDetail } from '#services/study_atlas'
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
    return inertia.render(
      'atlas',
      atlasIndex(
        (key) => (typeof request.input(key) === 'string' ? request.input(key) : undefined),
        context
      )
    )
  }
  async show({ params, request, response, inertia }: HttpContext) {
    const entry = atlasEntities.find((item) => item.id === params.id)
    if (!entry) return response.notFound({ message: 'That study entry could not be found.' })
    const context = atlasContext(request.input('passage'), request.input('translation'))
    if (request.input('passage') !== undefined && !context)
      return response.badRequest({
        message: 'Use a valid KJV chapter or verse range for the study passage.',
      })
    return inertia.render('atlas_entry', atlasDetail(entry, context))
  }
}
