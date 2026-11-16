import app from '@adonisjs/core/services/app'
import { readFile } from 'node:fs/promises'
import { findNameMeaning } from '#services/name_meanings'
import { normalizeFamilyTree, type FamilyPersonDetails } from '../../shared/family_tree.js'

let catalog: Promise<FamilyPersonDetails[]> | undefined

export async function familyPeople() {
  catalog ??= readFile(new URL('./doc:bible/family-tree.json', app.appRoot), 'utf8')
    .then((json) => normalizeFamilyTree(JSON.parse(json)))
    .then((people) =>
      people.map((person) => ({
        ...person,
        nameMeanings: person.name
          .split(/\/|\(|\)|\bor\b/)
          .map((name) => name.trim())
          .filter(Boolean)
          .flatMap((name) => {
            const meaning = findNameMeaning(name, {
              gender: person.sourceClass.split(/\s+/).includes('female') ? 'female' : 'male',
            })
            return meaning ? [{ name, ...meaning }] : []
          }),
      }))
    )
    .catch((error) => {
      catalog = undefined
      throw error
    })
  return catalog
}
