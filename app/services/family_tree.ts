import app from '@adonisjs/core/services/app'
import { readFile } from 'node:fs/promises'
import { familyCatalog } from './family_catalog.js'
import type { FamilyPersonDetails } from '../../shared/family_tree.js'

let catalog: Promise<FamilyPersonDetails[]> | undefined

export async function familyPeople() {
  catalog ??= readFile(new URL('./doc:bible/family-tree.json', app.appRoot), 'utf8')
    .then(familyCatalog)
    .catch((error) => {
      catalog = undefined
      throw error
    })
  return catalog
}
