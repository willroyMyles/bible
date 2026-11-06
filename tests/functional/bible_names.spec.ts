import { randomUUID } from 'node:crypto'
import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { parseNames, saveNames } from '#services/bible_names'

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
  assert.include(rows[0].meaning_data.sources, 'https://www.behindthename.com/name/abednego')
  await saveNames([{ ...record, name: 'Unmatched verification name' }])
  const updated = await db.connection('names').from('bible_names').where('source_key', key).first()
  assert.isNull(updated.meaning_data)
})
