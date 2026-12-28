import { findHebrewNames } from './hebrew_names.js'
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
        const record = {
          gender: person.sourceClass.split(/\s+/).includes('female') ? 'female' : 'male',
        }
        const meaning = findNameMeaning(name, record)
        const hebrew = findHebrewNames(name, record)
        return meaning || hebrew.length
          ? [{ name, text: meaning?.text, sources: meaning?.sources ?? [], hebrew }]
          : []
      }),
  }))
}
