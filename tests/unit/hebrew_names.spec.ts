import { test } from '@japa/runner'
import { findHebrewNames } from '#services/hebrew_names'

test.group('Hebrew name forms', () => {
  test('uses the name meaning, preserves alternatives and does not borrow secondary glosses', ({
    assert,
  }) => {
    assert.deepEqual(findHebrewNames(' David '), [
      { id: 'H1732', spelling: 'דָּוִד', transliteration: 'da.vid', meaning: 'beloved' },
    ])
    assert.deepEqual(
      findHebrewNames('Moses').map((form) => form.id),
      ['H4872']
    )
    assert.deepEqual(
      findHebrewNames('Daniel').map((form) => form.id),
      ['H1840']
    )
    assert.equal(findHebrewNames('Eve')[0].meaning, 'life or living')
    assert.equal(findHebrewNames('Abed-nego')[0].id, 'H5664')
    assert.sameMembers(
      findHebrewNames('Heber').map((form) => form.id),
      ['H2268', 'H5677']
    )
  })

  test('keeps categories and gender-specific forms distinct', ({ assert }) => {
    assert.sameMembers(
      findHebrewNames('Noah').map((form) => form.id),
      ['H5146', 'H5270']
    )
    assert.equal(findHebrewNames('Noah', { gender: 'female' })[0].meaning, 'motion')
    assert.equal(findHebrewNames('Noah', { gender: 'male' })[0].meaning, 'rest')
    assert.deepEqual(findHebrewNames('David', { category: 'place' }), [])
    assert.deepEqual(findHebrewNames('Judah', { category: 'nation' }), [])
    const bethlehem = findHebrewNames('Bethlehem', { category: 'place' })
    assert.lengthOf(bethlehem, 1)
    assert.include(bethlehem[0].meaning!, 'house of bread')
  })

  test('handles source categories, group names and missing meanings', ({ assert }) => {
    assert.equal(
      findHebrewNames('Euphrates', { category: 'object', subtype: 'River' })[0].meaning,
      'fruitfulness'
    )
    assert.equal(findHebrewNames('Levites', { category: 'nation' })[0].id, 'H3881')
    assert.isNull(findHebrewNames('Chub', { category: 'place' })[0].meaning)
  })

  test('links Greek variants to their sources and avoids invented Hebrew equivalents', ({
    assert,
  }) => {
    assert.deepEqual(
      findHebrewNames('John').map((form) => form.id),
      ['H3110']
    )
    assert.equal(findHebrewNames('Mary')[0].greekId, 'G3137')
    assert.equal(findHebrewNames('Jesus', { category: 'god' })[0].spelling, 'יֵשׁוּעַ')
    assert.deepEqual(findHebrewNames('Paul'), [])
    assert.deepEqual(findHebrewNames('Unlisted name'), [])
  })
})
