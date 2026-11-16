import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import env from '#start/env'
import {
  atlasContext,
  atlasEntities,
  atlasEvents,
  atlasKinds,
  atlasRelationships,
  findAtlasEntries,
  matchesContext,
  passageEntries,
  validateAtlas,
} from '#services/study_atlas'
import { randomUUID } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import { parseNames, saveNames } from '#services/bible_names'

const headers = () => ({
  'X-Inertia': 'true',
  'X-Inertia-Version': String(app.config.get('inertia.assetsVersion') ?? '1'),
  'Accept': 'application/json',
})
const baseUrl = () => `http://${env.get('HOST')}:${env.get('PORT')}`

test('study atlas catalog has valid citations, identities, coordinates, sources, and journey links', ({
  assert,
}) => {
  assert.deepEqual(validateAtlas(), [])
  assert.includeMembers(atlasKinds, [
    'person',
    'place',
    'nation',
    'object',
    'title',
    'custom',
    'festival',
    'office',
    'measurement',
    'term',
  ])
  assert.isAtLeast(atlasEntities.filter((entry) => entry.name === 'Joseph').length, 10)
  assert.lengthOf(
    atlasEntities.filter((entry) => entry.name === 'Bethlehem'),
    2
  )
  assert.equal(findAtlasEntries('Abram', '')[0].id, 'abraham')
  assert.deepEqual(
    findAtlasEntries('Israel', 'nation').map((entry) => entry.id),
    ['israel-nation']
  )
  assert.isUndefined(atlasEntities.find((entry) => entry.id === 'sinai')!.location?.coordinates)
  assert.equal(
    atlasRelationships.find(
      (relation) => relation.from === 'joseph-mary' && relation.to === 'jesus'
    )?.certainty,
    'qualified'
  )
  assert.include(atlasEvents.find((event) => event.id === 'fall-jerusalem')!.date, '587 or 586')
})

test('passage lookup uses valid KJV overlap and retains chapter or range context', ({ assert }) => {
  const context = atlasContext('Luke 2:4-7')!
  assert.equal(context.reference, 'Luke 2:4-7')
  assert.include(context.href, '#verse-4')
  assert.isTrue(matchesContext(['Luke 2:1-5'], context))
  assert.isFalse(matchesContext(['Luke 2:8-20'], context))
  assert.isFalse(matchesContext(['Luke 1:4-7'], context))
  assert.equal(atlasContext('Luke 2')?.endVerse, 52)
  for (const input of ['Luke 2:999', '//evil.test', '<script>', ['Luke 2'], '', 'Luke 0'])
    assert.isNull(atlasContext(input))
  assert.include(
    passageEntries('luke', 2).map((entry) => entry.id),
    'joseph-mary'
  )
  assert.notInclude(
    passageEntries('luke', 2).map((entry) => entry.id),
    'joseph-patriarch'
  )
  assert.includeMembers(
    findAtlasEntries('', 'person', context)
      .map((entry) => entry.id)
      .sort(),
    ['augustus', 'jesus', 'joseph-mary', 'mary-jesus']
  )
})

test('public atlas routes preserve context, bound input, and reject invalid identities', async ({
  assert,
}) => {
  const response = await fetch(`${baseUrl()}/atlas?search=Abram&passage=Luke%202%3A4-7`, {
    headers: headers(),
  })
  assert.equal(response.status, 200)
  const page = (await response.json()) as any
  assert.equal(page.component, 'atlas')
  assert.equal(page.props.entries[0].id, 'abraham')
  assert.equal(page.props.context.reference, 'Luke 2:4-7')
  assert.deepEqual(page.props.places, [])
  const detailResponse = await fetch(`${baseUrl()}/atlas/joseph-mary?passage=Luke%202`, {
    headers: headers(),
  })
  const detail = (await detailResponse.json()) as any
  assert.include(
    detail.props.sameName.map((entry: any) => entry.id),
    'joseph-patriarch'
  )
  assert.equal(detail.props.context.reference, 'Luke 2')
  const emptyResponse = await fetch(`${baseUrl()}/atlas?passage=Obadiah%201&scope=passage`, {
    headers: headers(),
  })
  const empty = (await emptyResponse.json()) as any
  assert.isAbove(empty.props.pagination.total, 0)
  for (const path of ['/atlas/missing', '/names/invalid', '/names/9007199254740992']) {
    const invalid = await fetch(`${baseUrl()}${path}`, { headers: headers() })
    assert.equal(invalid.status, 404)
  }
  for (const path of ['/atlas?passage=Luke%2099', '/atlas/abraham?passage[]=Luke%202']) {
    const invalid = await fetch(`${baseUrl()}${path}`, { headers: headers() })
    assert.equal(invalid.status, 400)
  }
  const mapResponse = await fetch(`${baseUrl()}/atlas?view=map`, { headers: headers() })
  const map = (await mapResponse.json()) as any
  assert.isAbove(map.props.places.length, 0)
  assert.lengthOf(map.props.journeys, 1)
  const scopedMapResponse = await fetch(
    `${baseUrl()}/atlas?view=map&passage=Luke%202&scope=passage`,
    { headers: headers() }
  )
  const scopedMap = (await scopedMapResponse.json()) as any
  assert.notInclude(
    scopedMap.props.places.map((place: any) => place.id),
    'sinai'
  )
  const readerResponse = await fetch(`${baseUrl()}/bible?reference=Luke%202%3A4-7`, {
    headers: headers(),
  })
  const reader = (await readerResponse.json()) as any
  assert.include(
    reader.props.studyEntries.map((entry: any) => entry.id),
    'bethlehem-judah'
  )
})

test('Names entity pages retain source identities and unverified aliases without automatic merging', async ({
  assert,
  cleanup,
}) => {
  const entries = [
    {
      id: randomUUID(),
      name: 'Joseph',
      category: 'person',
      description: '<script>alert(1)</script>',
      aliasOf: 'Joseph',
      refs: ['Luke 2:4'],
    },
    { id: randomUUID(), name: 'Joseph', category: 'person', refs: ['Genesis 30:24'] },
  ]
  const keys = parseNames(entries).map((entry) => entry.source_key)
  cleanup(async () => {
    await db.connection('names').from('bible_names').whereIn('source_key', keys).delete()
  })
  await saveNames(entries)
  const rows = await db.connection('names').from('bible_names').whereIn('source_key', keys)
  assert.lengthOf(rows, 2)
  for (const row of rows) {
    const response = await fetch(`${baseUrl()}/names/${row.id}`, { headers: headers() })
    assert.equal(response.status, 200)
    const page = (await response.json()) as any
    assert.equal(page.component, 'name_entry')
    assert.equal(page.props.record.sourceKey, row.source_key)
    assert.deepEqual(page.props.record.data, row.source_data)
  }
})

test('Theographic JSON expands passage coverage while preserving identities and source qualifications', ({
  assert,
}) => {
  assert.lengthOf(atlasEntities, 4371)
  const paul = atlasEntities.find((entry) => entry.sourceRecord?.slug === 'paul_2479')!
  assert.equal(paul.name, 'Paul')
  assert.isAbove(paul.dictionary!.length, 0)
  assert.include(
    passageEntries('acts', 16).map((entry) => entry.id),
    paul.id
  )
  assert.include(
    findAtlasEntries('Saul', 'person').map((entry) => entry.id),
    paul.id
  )
  assert.equal(atlasEntities.filter((entry) => entry.sourceRecord?.slug === 'abraham_58').length, 1)
  assert.equal(
    atlasEntities.find((entry) => entry.id === 'abraham')!.sourceRecord?.slug,
    'abraham_58'
  )
  assert.equal(
    atlasEntities.find((entry) => entry.id === 'theographic-recfa19LQGbnLBD0G')!.location
      ?.confidence,
    'disputed'
  )
  assert.isUndefined(
    atlasEntities.find((entry) => entry.id === 'theographic-recfa19LQGbnLBD0G')!.location
      ?.coordinates
  )
  const imported = atlasEvents.filter((event) => event.model === 'theographic')
  assert.lengthOf(imported, 450)
  assert.equal(
    imported.find((event) => event.title === 'Creation of all things')!.date,
    '4004 BCE · Theographic chronology'
  )
  assert.isAbove(imported.find((event) => event.title === 'Death of Joshua')!.warnings!.length, 0)
  assert.isTrue(
    atlasRelationships
      .filter((relation) => relation.sources?.includes('theographic'))
      .every((relation) => relation.certainty === 'qualified' && !!relation.note)
  )
})

test('expanded atlas bounds result pages, preserves filters, and sends only relevant detail entities', async ({
  assert,
}) => {
  const get = async (path: string) => {
    const response = await fetch(`${baseUrl()}${path}`, { headers: headers() })
    assert.equal(response.status, 200)
    return ((await response.json()) as any).props
  }
  const first = await get('/atlas?kind=person&passage=Acts%2016')
  const second = await get('/atlas?kind=person&passage=Acts%2016&page=2')
  assert.lengthOf(first.entries, 40)
  assert.equal(first.pagination.total, 3067)
  assert.equal(second.pagination.page, 2)
  assert.equal(second.context.reference, 'Acts 16')
  assert.isFalse(
    first.entries.some((entry: any) => second.entries.some((other: any) => other.id === entry.id))
  )
  const last = await get('/atlas?kind=person&page=999999')
  assert.equal(last.pagination.page, last.pagination.totalPages)
  const empty = await get('/atlas?search=zzzz-no-entry&page=3')
  assert.equal(empty.pagination.page, 1)
  assert.equal(empty.pagination.total, 0)
  const detail = await get('/atlas/abraham')
  assert.isBelow(detail.entities.length, 200)
  assert.isTrue(
    detail.family.every((relation: any) => relation.from === 'abraham' || relation.to === 'abraham')
  )
  const map = await get('/atlas?view=map&search=Rome')
  assert.isAbove(map.places.length, 0)
  assert.isTrue(
    map.places.some((place: any) => place.name === 'Rome' && place.location?.coordinates?.[1] < 13)
  )
  assert.isTrue(map.places.every((place: any) => !place.dictionary && place.references.length <= 6))
  const timeline = await get('/atlas?view=timeline&passage=Acts%2016&scope=passage')
  assert.isAbove(timeline.events.length, 0)
  assert.isTrue(
    timeline.events.every((event: any) => matchesContext(event.references, atlasContext('Acts 16')))
  )
})
