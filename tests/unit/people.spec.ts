import { test } from '@japa/runner'
import { readFile } from 'node:fs/promises'
import { peopleLinks } from '../../shared/people.js'
import { normalizeFamilyTree } from '../../shared/family_tree.js'
import { atlasEntities } from '../../app/data/study_atlas.js'

test('curated links identify a specific family node and an Atlas person', async ({ assert }) => {
  const family = normalizeFamilyTree(
    JSON.parse(await readFile(new URL('../../doc:bible/family-tree.json', import.meta.url), 'utf8'))
  )
  for (const link of peopleLinks) {
    assert.equal(family.find((person) => person.id === link.family)?.name, link.sourceName)
    assert.equal(atlasEntities.find((person) => person.id === link.id)?.kind, 'person')
  }
  assert.lengthOf(
    peopleLinks.filter((person) => person.name === 'Joseph'),
    1
  )
  assert.isAbove(family.filter((person) => person.name === 'Joseph').length, 1)
})
