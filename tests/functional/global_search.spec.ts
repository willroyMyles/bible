import { test } from '@japa/runner'
import env from '#start/env'
import type { SearchResponse } from '../../shared/global_search.js'

const base = () => `http://${env.get('HOST')}:${env.get('PORT')}`
test('master search finds passages, text, topics, words, people and navigation', async ({
  assert,
}) => {
  for (const [query, expected] of [
    ['John 3:16–18', 'Jump to passage'],
    ['For God so loved the world', 'Bible · KJV'],
    ['faith', 'Topics'],
    ['G26', 'Concordance'],
    ['G6000', 'Concordance'],
    ['H1254B', 'Concordance'],
    ['Abraham', 'Family tree'],
    ['Jerusalem', 'Study atlas'],
    ['settings', 'Go to tab'],
  ]) {
    const response = await fetch(`${base()}/search?q=${encodeURIComponent(query)}`)
    assert.equal(response.status, 200)
    const result = (await response.json()) as SearchResponse
    assert.include(
      result.groups.map((group) => group.label),
      expected,
      query
    )
    assert.isTrue(
      result.groups.every((group) => group.results.every((r) => r.href.startsWith('/')))
    )
    if (expected === 'Jump to passage') {
      assert.include(result.groups[0].results[0].href, 'verse=16&endVerse=18')
      assert.include(result.groups[0].results[0].crossHref!, 'John%203%3A16')
    }
  }
})

test('master search validates input and translation-specific verse jumps', async ({ assert }) => {
  for (const query of ['q[]=faith', `q=${'a'.repeat(201)}`]) {
    const response = await fetch(`${base()}/search?${query}`)
    assert.equal(response.status, 400)
  }
  for (const query of [
    'q=x',
    'q=John%203%3A999',
    'q=John%203%3A18-16',
    'q=Acts%208%3A37&translation=rv',
  ]) {
    const response = await fetch(`${base()}/search?${query}`)
    const result = (await response.json()) as SearchResponse
    assert.notInclude(
      result.groups.map((group) => group.label),
      'Jump to passage'
    )
  }
  const response = await fetch(`${base()}/search?q=Acts%208%3A40&translation=rv`)
  const result = (await response.json()) as SearchResponse
  assert.include(result.groups[0].results[0].href, 'translation=rv')
})

test('phrase searches prioritize the selected text and exact topics', async ({ assert }) => {
  const search = async (q: string, translation = 'kjv') => {
    const result = await fetch(base() + '/search?' + new URLSearchParams({ q, translation }))
    return ((await result.json()) as SearchResponse).groups
  }
  const bsb = await search('love is patient', 'bsb')
  assert.equal(bsb[0].label, 'Bible · BSB')
  const verse = bsb[0].results[0]
  assert.equal(verse.title, '1 Corinthians 13:4')
  assert.include(verse.href, 'translation=bsb')
  assert.equal(new URL(verse.crossHref!, base()).searchParams.get('verse'), verse.title)
  assert.equal(bsb.flatMap((g) => g.results).filter((r) => r.title === verse.title).length, 1)
  const psalm = await search('still and know')
  const topic = await search('forgiveness')
  assert.equal(psalm[0].results[0].title, 'Psalms 46:10')
  assert.equal(topic[0].results[0].title, 'Forgiveness')
})
