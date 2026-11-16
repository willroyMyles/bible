import { test } from '@japa/runner'
import { parseImpactusPost, plainText, safeSourceUrl, shorten } from '#services/impactus_parser'
import { parsePreferences } from '#services/devotionals'
import { impactusPost } from '../fixtures/impactus.js'

test('Impactus parser extracts metadata without storing article markup or body', ({ assert }) => {
  const parsed = parseImpactusPost(impactusPost())
  assert.equal(parsed.title, 'Hope & Courage')
  assert.equal(parsed.author, 'José Writer')
  assert.equal(parsed.published_date, '2026-11-10')
  assert.equal(parsed.theme, 'Courage')
  assert.lengthOf(JSON.parse(parsed.scripture), 2)
  assert.lengthOf(JSON.parse(parsed.terms), 3)
  assert.include(parsed.search_text, 'jose')
  assert.include(parsed.search_text, 'joshua')
  assert.notInclude(JSON.stringify(parsed), 'full body must never')
  assert.notInclude(JSON.stringify(parsed), 'danger()')
  assert.equal(JSON.parse(parsed.source_metadata).id, impactusPost().id)
})

test('HTML parsing handles encoded text, block spacing, scripts, and fallback excerpts', ({
  assert,
}) => {
  assert.equal(
    plainText('<p>A &amp; B &#8217; &eacute;</p><style>hidden</style><p>Second<br>line</p>'),
    'A & B ’ é\nSecond\nline'
  )
  const post = impactusPost()
  post.excerpt.rendered = ''
  const parsed = parseImpactusPost(post)
  assert.equal(parsed.excerpt, 'This full body must never reach previews.')
  assert.equal(shorten('A short sentence', 160), 'A short sentence')
  assert.isAtMost(shorten('A long sentence '.repeat(100), 160).length, 160)
})

test('rejects malformed, protected, unsafe, non-devotional, and incomplete embedded posts', ({
  assert,
}) => {
  for (const override of [
    { id: -1 },
    { status: 'draft' },
    { title: { rendered: '' } },
    { date: 'not-a-date' },
    { link: 'javascript:alert(1)' },
    { categories: [10] },
    { content: { protected: true } },
    { _embedded: {} },
  ])
    assert.throws(() => parseImpactusPost({ ...impactusPost(), ...override }))
  for (const url of [
    'https://impactus.org.evil.test/',
    'http://impactus.org/',
    'https://user@impactus.org/',
    'data:text/html,a',
  ])
    assert.isNull(safeSourceUrl(url))
})

test('display preferences accept form values and reject unsupported choices', ({ assert }) => {
  assert.deepEqual(parsePreferences({ pageSize: '12', previewLength: '160', showImages: 'on' }), {
    pageSize: 12,
    previewLength: 160,
    showImages: true,
  })
  assert.isFalse(parsePreferences({ pageSize: 24, previewLength: 240 }).showImages)
  assert.throws(() => parsePreferences({ pageSize: 100000, previewLength: 240 }))
})
