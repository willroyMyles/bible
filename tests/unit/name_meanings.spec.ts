import { test } from '@japa/runner'
import { findNameMeaning } from '#services/name_meanings'
import { biblicalNameMeanings } from '../../app/data/biblical_name_meanings.js'

test.group('Behind the Name meanings', () => {
  test('matches spelling punctuation and resolves sourced variants', ({ assert }) => {
    assert.equal(findNameMeaning(' Abed-nego ')?.text, 'Servant of Nebo.')
    const matthew = findNameMeaning('Matthew')!
    assert.equal(matthew.text, 'Gift of Yahweh.')
    assert.include(matthew.sources, 'https://www.behindthename.com/name/mattithiah')
    assert.equal(findNameMeaning('Tobit')?.text, 'My good.')
    assert.equal(findNameMeaning('Tiglath-pileser')?.text, 'My trust is in the son of Esharra.')
  })

  test('preserves uncertainty and distinguishes different Hebrew names', ({ assert }) => {
    assert.include(findNameMeaning('Aaron')!.text, 'Meaning uncertain')
    assert.include(findNameMeaning('Mary')!.text, 'Meaning uncertain')
    assert.equal(findNameMeaning('Noah', { gender: 'male' })?.text, 'Rest, repose.')
    assert.equal(findNameMeaning('Noah', { gender: 'female' })?.text, 'Motion.')
    assert.include(findNameMeaning('Noah')!.text, 'different Hebrew names')
    assert.lengthOf(findNameMeaning('Ezer')!.sources, 2)
  })

  test('does not guess missing names or attach personal meanings to places', ({ assert }) => {
    assert.isNull(findNameMeaning('Unlisted name'))
    assert.isNull(findNameMeaning('Abel', { category: 'place' }))
    assert.isNull(findNameMeaning('Judah', { category: 'nation' }))
    assert.equal(
      findNameMeaning('Baal', { category: 'pagan-god' })?.text,
      'Lord, master, possessor.'
    )
  })

  test('all 658 source entries have factual glosses and safe source links', ({ assert }) => {
    assert.lengthOf(biblicalNameMeanings, 658)
    for (const entry of biblicalNameMeanings) {
      assert.isNotEmpty(entry.text.trim())
      assert.isAbove(entry.sources.length, 0)
      for (const source of entry.sources) {
        assert.match(source, /^https:\/\/www\.behindthename\.com\/name\/[a-z0-9-]+$/)
      }
    }
  })
})
