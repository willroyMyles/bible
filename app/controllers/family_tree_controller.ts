import type { HttpContext } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import { readFile } from 'node:fs/promises'
import { normalizeFamilyTree, type FamilyPerson } from '../../shared/family_tree.js'

let catalog: Promise<FamilyPerson[]> | undefined

export default class FamilyTreeController {
  async index({ request, inertia }: HttpContext) {
    catalog ??= readFile(new URL('./doc:bible/family-tree.json', app.appRoot), 'utf8')
      .then((json) => normalizeFamilyTree(JSON.parse(json)))
      .catch((error) => {
        catalog = undefined
        throw error
      })
    const people = await catalog
    return inertia.render('family_tree', {
      people,
      view: request.input('view') === 'graph' ? 'graph' : 'fan',
    })
  }
}
