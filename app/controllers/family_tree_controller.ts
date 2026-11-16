import type { HttpContext } from '@adonisjs/core/http'
import { familyPeople } from '#services/family_tree'

export default class FamilyTreeController {
  async index({ request, inertia }: HttpContext) {
    const people = await familyPeople()
    return inertia.render('family_tree', {
      people,
      person: people.some((p) => p.id === request.input('person'))
        ? request.input('person')
        : people[0].id,
      view: request.input('view') === 'graph' ? 'graph' : 'fan',
    })
  }
}
