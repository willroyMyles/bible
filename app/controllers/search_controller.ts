import type { HttpContext } from '@adonisjs/core/http'
import { globalSearch } from '#services/global_search'

export default class SearchController {
  async index({ request, response }: HttpContext) {
    const query = request.input('q', '')
    if (typeof query !== 'string' || query.length > 200)
      return response.badRequest({ message: 'Search must be text of at most 200 characters.' })
    response.header('Cache-Control', 'no-store')
    if (query.trim().length < 2) return { groups: [], unavailable: [] }
    return globalSearch(query.trim(), request.input('translation'))
  }
}
