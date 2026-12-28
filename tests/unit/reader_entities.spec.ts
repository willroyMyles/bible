import { test } from '@japa/runner'
import { bereanEntityMatch, readerEntityMatches } from '../../shared/reader_entities.js'
import type { ReaderAtlasEntry } from '../../shared/study_atlas.js'

function entry(id: string, terms: string[], verses = [1]): ReaderAtlasEntry {
  return {
    id,
    terms,
    verses,
    name: terms[0],
    qualifier: '',
    kind: 'person',
    summary: '',
    article: [],
    references: [],
    sources: [],
  }
}

test('inline study matches whole words, aliases, possessives and longest phrases without changing text', ({
  assert,
}) => {
  const text = 'Israelite, Israel’s people in the land of Israel; ABRAM and Abram.'
  const matches = readerEntityMatches(
    text,
    [
      entry('israel', ['Israel']),
      entry('land', ['land of Israel']),
      entry('abraham', ['Abraham', 'Abram']),
    ],
    1
  )
  assert.deepEqual(
    matches.map((match) => text.slice(match.start, match.end)),
    ['Israel', 'land of Israel', 'ABRAM', 'Abram']
  )
  assert.deepEqual(
    matches.map((match) => match.entries[0].id),
    ['israel', 'land', 'abraham', 'abraham']
  )
})

test('inline study resolves identities by verse and preserves ambiguity when needed', ({
  assert,
}) => {
  const entries = [entry('first', ['Mary'], [1]), entry('second', ['Mary'], [2])]
  assert.deepEqual(
    readerEntityMatches('Mary', entries, 2)[0].entries.map((item) => item.id),
    ['second']
  )
  assert.lengthOf(readerEntityMatches('Mary', entries, 3)[0].entries, 2)
  assert.lengthOf(readerEntityMatches('No match', entries, 1), 0)
})

test('a lowercase noun is not a divine name even when the source lists it as an alias', ({
  assert,
}) => {
  const text = 'their father, the Father, his hosts, God and LORD'
  const entries = [entry('god', ['God', 'Father', 'father', 'hosts', 'LORD'])]
  assert.deepEqual(
    readerEntityMatches(text, entries, 1).map(({ start, end }) => text.slice(start, end)),
    ['Father', 'God', 'LORD']
  )
})

test('Berean comparisons require a whole phrase with one unambiguous number', ({ assert }) => {
  const word = (gloss: string, id: string) => ({
    gloss,
    id,
    text: '',
    language: 'hebrew' as const,
    transliteration: null,
    parsing: null,
  })
  assert.equal(bereanEntityMatch('Eden', [word('in Eden', 'H5731')]), 'H5731')
  assert.isNull(bereanEntityMatch('Eden', [word('Edenite', 'H5731')]))
  assert.isNull(bereanEntityMatch('God', [word('[God] said', 'H559')]))
  assert.isNull(bereanEntityMatch('God', [word('God', 'H430'), word('God', 'H410')]))
})
