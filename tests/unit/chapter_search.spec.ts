import { test } from '@japa/runner'
import { chapterWordMatches } from '../../shared/chapter_search.js'

test('chapter search matches whole words regardless of case and next to punctuation', ({
  assert,
}) => {
  const text = 'He, THE he; them. hé he2 he_ he.'
  assert.deepEqual(
    chapterWordMatches(text, ' he ').map((m) => text.slice(m.start, m.end)),
    ['He', 'he', 'he']
  )
  assert.deepEqual(chapterWordMatches('Loved, love, lovely, LOVE.', 'love'), [
    { start: 7, end: 11 },
    { start: 21, end: 25 },
  ])
})

test('chapter search treats patterns literally and handles empty queries and phrases', ({
  assert,
}) => {
  assert.deepEqual(chapterWordMatches('God made the world.', '  '), [])
  assert.deepEqual(chapterWordMatches('God made the world.', '.*'), [])
  assert.deepEqual(chapterWordMatches('God made the world.', '['), [])
  assert.deepEqual(chapterWordMatches('The Holy  Spirit.', 'holy spirit'), [{ start: 4, end: 16 }])
})
