import { test } from '@japa/runner'
import { readFile } from 'node:fs/promises'
import { normalizeFamilyTree, familyBranch, layoutFamily } from '../../shared/family_tree.js'

test('family source includes collapsed branches and preserves repeated identities', async ({
  assert,
}) => {
  const source = JSON.parse(
    await readFile(new URL('../../doc:bible/family-tree.json', import.meta.url), 'utf8')
  )
  const people = normalizeFamilyTree(source)
  assert.lengthOf(people, 1005)
  assert.lengthOf(familyBranch(people, '0').visible, 1005)
  assert.lengthOf(familyBranch(people, '0', 75).visible, 1005)
  assert.isAbove(
    familyBranch(people, '0', 20).visible.length,
    familyBranch(people, '0', 6).visible.length
  )
  assert.equal(new Set(people.map((person) => person.id)).size, people.length)
  assert.equal(Math.max(...people.map((person) => person.generation)), 74)
  assert.isAbove(people.filter((person) => person.name === 'Enoch').length, 1)
  const jabal = people.find((person) => person.name === 'Jabal')!
  assert.equal(people.find((person) => person.id === jabal.parentId)!.name, 'Lamech')
  assert.include(jabal.detail, 'Genesis 4:20')
  const abraham = people.find((person) => person.name === 'Abram/Abraham')!
  assert.notInclude(abraham.detail, '<br>')
  assert.include(abraham.detail, '\n')
})

test('branches retain complete generations and graph positions stay finite and inside bounds', ({
  assert,
}) => {
  const people = normalizeFamilyTree({
    name: 'Root',
    children: [
      { name: 'Same', children: [{ name: 'Leaf' }] },
      { name: 'Same', children: '', _children: [{ name: 'Hidden' }] },
    ],
  })
  const branch = familyBranch(people, '0', 2)
  assert.lengthOf(branch.visible, 3)
  assert.deepEqual(
    familyBranch(people, '0.1', 3).visible.map((person) => person.name),
    ['Same', 'Hidden']
  )
  for (const radial of [true, false]) {
    const graph = layoutFamily(people, radial)
    for (const point of graph.points) {
      assert.isTrue(Number.isFinite(point.x) && Number.isFinite(point.y))
      assert.isAbove(point.x, 77)
      assert.isAbove(point.y, 25)
      assert.isBelow(point.x + 77, graph.width)
      assert.isBelow(point.y + 25, graph.height)
    }
  }
})

test('family details pair Hebrew forms with each name and keep source chronology intact', async ({
  assert,
}) => {
  const { familyCatalog } = await import('#services/family_catalog')
  const { formatSourceNumber } = await import('../../shared/format_number.js')
  const people = familyCatalog(
    await readFile(new URL('../../doc:bible/family-tree.json', import.meta.url), 'utf8')
  )
  const kenan = people.find((person) => person.name === 'Kenan')!
  assert.equal(kenan.nameMeanings[0].hebrew[0].id, 'H7018')
  assert.equal(kenan.nameMeanings[0].hebrew[0].meaning, 'possession')
  assert.include(kenan.nameMeanings[0].text!, 'Possibly')
  assert.equal(kenan.birth, '3599')
  assert.equal(formatSourceNumber(kenan.birth), '3,599')
  assert.equal(formatSourceNumber(kenan.age), '910')
  assert.equal(formatSourceNumber('??'), '??')
  const abraham = people.find((person) => person.name === 'Abram/Abraham')!
  assert.deepEqual(
    abraham.nameMeanings.map((item) => item.hebrew[0].id),
    ['H87', 'H85']
  )
})
