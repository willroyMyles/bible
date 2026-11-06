import { test } from '@japa/runner'
import { parseNames, saveNames } from '#services/bible_names'

test.group('Names response validation', () => {
  test('preserves all fields and nested references', ({ assert }) => {
    const record = {
      id: 3,
      name: 'Aaron',
      meaning: 'Example meaning',
      references: ['Exodus 4:14'],
      extra: { count: 2 },
    }
    const [row] = parseNames({ data: [record] })
    assert.equal(row.name, 'Aaron')
    assert.deepEqual(JSON.parse(row.source_data), record)
  })

  test('handles string names and case-sensitive source labels', ({ assert }) => {
    assert.equal(parseNames(['Aaron'])[0].name, 'Aaron')
    assert.equal(parseNames({ names: [{ Name: 'Abel' }] })[0].name, 'Abel')
  })

  test('rejects errors, empty responses, invalid rows, and duplicate identities', ({ assert }) => {
    for (const payload of [
      { error: 'Blocked' },
      [],
      [{ name: '' }],
      [{ name: 'Abel' }, null],
      [
        { id: 1, name: 'Abel' },
        { id: 1, name: 'Aaron' },
      ],
    ]) {
      assert.throws(() => parseNames(payload))
    }
  })

  test('keeps the same identity when source details change', ({ assert }) => {
    const [before] = parseNames([{ name: 'Aaron', meaning: 'Before' }])
    const [after] = parseNames([{ name: 'Aaron', meaning: 'After' }])
    assert.equal(before.source_key, after.source_key)
  })
})

test('rejects incomplete responses before accessing the database', async ({ assert }) => {
  await assert.rejects(
    () => saveNames({ meta: { total: 3435 }, names: [{ name: 'Aaron' }] }),
    /Expected 3435 names but received 1/
  )
})
