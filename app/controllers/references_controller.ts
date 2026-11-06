import type { HttpContext } from '@adonisjs/core/http'
import { browseReferences } from '#services/bible_references'

export default class ReferencesController {
  async index({ request, inertia }: HttpContext) {
    return inertia.render(
      'reference',
      browseReferences(
        request.input('category'),
        request.input('search'),
        request.input('testament')
      )
    )
  }
}
