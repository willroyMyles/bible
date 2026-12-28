import type { HebrewName } from './hebrew_names.js'

/** The imported hierarchy is kept intact; equal names are distinct entries. */
export type FamilySource = {
  name: string
  class?: string
  detail?: string
  age?: string
  birth?: string
  death?: string
  spouse?: string
  children?: FamilySource[] | string
  _children?: FamilySource[] | string
}

export type FamilyPerson = {
  id: string
  name: string
  parentId: string | null
  childIds: string[]
  generation: number
  sourceClass: string
  detail: string
  age: string
  birth: string
  death: string
  spouse: string
}

export type FamilyPersonDetails = FamilyPerson & {
  nameMeanings: { name: string; text?: string; sources: string[]; hebrew: HebrewName[] }[]
}

export function normalizeFamilyTree(source: FamilySource): FamilyPerson[] {
  const people: FamilyPerson[] = []
  function visit(node: FamilySource, id: string, parentId: string | null, generation: number) {
    const children = [
      ...(Array.isArray(node.children) ? node.children : []),
      ...(Array.isArray(node._children) ? node._children : []),
    ]
    people.push({
      id,
      name: node.name,
      parentId,
      childIds: children.map((_, index) => `${id}.${index}`),
      generation,
      sourceClass: node.class || '',
      detail: (node.detail || '').replace(/<br\s*\/?\s*>/gi, '\n').replace(/<[^>]*>/g, ''),
      age: node.age || '',
      birth: node.birth || '',
      death: node.death || '',
      spouse: node.spouse || '',
    })
    children.forEach((child, index) => visit(child, `${id}.${index}`, id, generation + 1))
  }
  visit(source, '0', null, 0)
  return people
}

export function familyBranch(
  people: FamilyPerson[],
  rootId: string,
  generations: number = Infinity
) {
  const byId = new Map(people.map((person) => [person.id, person]))
  const root = byId.get(rootId) || people[0]
  const visible = [root]
  let layer = [root]
  for (let depth = 1; depth < generations; depth++) {
    const next = layer.flatMap((person) => person.childIds.map((id) => byId.get(id)!))
    visible.push(...next)
    layer = next
    if (!layer.length) break
  }
  return { root, visible }
}

export function layoutFamily(people: FamilyPerson[], radial: boolean) {
  const root = people[0]
  const byId = new Map(people.map((person) => [person.id, person]))
  const slots = new Map<string, number>()
  let leaves = 0
  function place(person: FamilyPerson): number {
    const children = person.childIds.filter((id) => byId.has(id)).map((id) => byId.get(id)!)
    const childSlots = children.map(place)
    const slot = children.length
      ? (childSlots[0] + childSlots[childSlots.length - 1]) / 2
      : leaves++
    slots.set(person.id, slot)
    return slot
  }
  place(root)
  const depth = Math.max(...people.map((person) => person.generation - root.generation))
  const step = radial ? Math.max(165, (leaves * 165) / (2 * Math.PI * Math.max(1, depth))) : 205
  const radius = depth * step
  const width = radial ? (radius + 120) * 2 : (depth + 1) * step + 40
  const height = radial ? width : Math.max(360, leaves * 78 + 40)
  const points = people.map((person) => {
    const level = person.generation - root.generation
    const angle = ((slots.get(person.id)! + 0.5) / Math.max(leaves, 1)) * Math.PI * 2 - Math.PI / 2
    return {
      person,
      x: radial ? width / 2 + Math.cos(angle) * level * step : 110 + level * step,
      y: radial
        ? height / 2 + Math.sin(angle) * level * step
        : 40 + slots.get(person.id)! * 78 + (height - (leaves * 78 + 40)) / 2,
    }
  })
  return { points, width, height }
}
