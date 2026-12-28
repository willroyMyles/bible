import type { HttpContext } from '@adonisjs/core/http'
import { familyPeople } from '#services/family_tree'

export default class FamilyTreeController {
  async index({ request, inertia }: HttpContext) {
    const people = await familyPeople()
    return inertia.render('family_tree', {
      people,
      search:
        typeof request.input('search') === 'string' ? request.input('search').slice(0, 100) : '',
      root: people.some((p) => p.id === request.input('root')) ? request.input('root') : null,
      person: people.some((p) => p.id === request.input('person'))
        ? request.input('person')
        : people[0].id,
      view: ['graph', 'timeline'].includes(request.input('view')) ? request.input('view') : 'fan',
    })
  }
}
