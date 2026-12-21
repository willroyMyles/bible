import { randomUUID } from 'node:crypto'
import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { globalSearch } from '#services/global_search'
import { parseNames, saveNames, searchNames } from '#services/bible_names'

test('Names prioritizes Isaac for either spelling and keeps Issachar searchable', async ({
  assert,
  cleanup,
}) => {
  const records = [
    { id: randomUUID(), name: 'Isaac' },
    { id: randomUUID(), name: 'Issachar' },
    { id: randomUUID(), name: 'Abraham', description: 'Father of Isaac' },
  ]
  const keys = parseNames(records).map((record) => record.source_key)
  cleanup(async () => {
    await db.connection('names').from('bible_names').whereIn('source_key', keys).delete()
  })
  await saveNames(records)

  for (const search of ['Isaac', 'iSsAc']) {
    const matches = await searchNames(search).whereIn('source_key', keys).orderBy('name')
    assert.deepEqual(
      matches.map((row) => row.name),
      ['Isaac', search === 'Isaac' ? 'Abraham' : 'Issachar']
    )
  }
  const results = await globalSearch('issac', 'kjv')
  const names = results.groups.find((group) => group.label === 'Names')
  assert.equal(names?.results[0].title, 'Isaac')
  const exact = await searchNames('iSaAc', true).whereIn('source_key', keys)
  assert.deepEqual(
    exact.map((row) => row.name),
    ['Isaac']
  )
  assert.isEmpty(await searchNames('issac', true).whereIn('source_key', keys))
})

test('PostgreSQL persists the source response and repeated imports update it', async ({
  assert,
  cleanup,
}) => {
  const id = `test-${randomUUID()}`
  const record = { id, name: 'Persistence test', meaning: 'Before', references: ['Example 1:1'] }
  const key = parseNames([record])[0].source_key
  cleanup(async () => {
    await db.connection('names').from('bible_names').where('source_key', key).delete()
  })
  await saveNames([record])
  await saveNames({
    meta: { source: 'database', translation: 'KJV', total: 1 },
    names: [{ ...record, meaning: 'After' }],
  })
  const rows = await db.connection('names').from('bible_names').where('source_key', key)
  assert.lengthOf(rows, 1)
  assert.deepEqual(rows[0].source_meta, { source: 'database', translation: 'KJV', total: 1 })
  assert.deepEqual(rows[0].source_data, { ...record, meaning: 'After' })
  await assert.rejects(() =>
    saveNames([{ ...record, meaning: 'Invalid replacement' }, { name: '' }])
  )
  const unchanged = await db
    .connection('names')
    .from('bible_names')
    .where('source_key', key)
    .first()
  assert.equal(unchanged.source_data.meaning, 'After')
})

test('meanings persist separately and survive repeat imports without changing the source', async ({
  assert,
  cleanup,
}) => {
  const record = {
    id: `test-${randomUUID()}`,
    name: 'Abed-nego',
    category: 'person',
    description: 'Original BibleAsk details',
  }
  const key = parseNames([record])[0].source_key
  cleanup(async () => {
    await db.connection('names').from('bible_names').where('source_key', key).delete()
  })
  await saveNames([record])
  await saveNames([record])
  const rows = await db.connection('names').from('bible_names').where('source_key', key)
  assert.lengthOf(rows, 1)
  assert.deepEqual(rows[0].source_data, record)
  assert.equal(rows[0].meaning_data.text, 'Servant of Nebo.')
  assert.equal(rows[0].hebrew_data[0].id, 'H5664')
  for (const search of ['עבד נגו', 'עֲבֵד נְגוֹ', 'servant of Nebo', 'aved nego']) {
    const match = await searchNames(search).where('source_key', key).first()
    assert.equal(match?.id, rows[0].id, search)
    const exact = await searchNames(search, true).where('source_key', key).first()
    assert.equal(exact?.id, search === 'servant of Nebo' ? undefined : rows[0].id, search)
  }
  const results = await globalSearch('עבד נגו', 'kjv')
  const names = results.groups.find((group) => group.label === 'Names')
  assert.isTrue(names?.results.some((result) => result.href === `/names/${rows[0].id}`))
  assert.include(rows[0].meaning_data.sources, 'https://www.behindthename.com/name/abednego')
  await saveNames([{ ...record, name: 'Unmatched verification name' }])
  const updated = await db.connection('names').from('bible_names').where('source_key', key).first()
  assert.isNull(updated.meaning_data)
  assert.isNull(updated.hebrew_data)
})
