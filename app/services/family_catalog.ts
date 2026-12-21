import { findNameMeaning } from './name_meanings.js'
import { normalizeFamilyTree, type FamilyPersonDetails } from '../../shared/family_tree.js'

export function familyCatalog(json: string): FamilyPersonDetails[] {
  const people = normalizeFamilyTree(JSON.parse(json))
  return people.map((person) => ({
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
}
