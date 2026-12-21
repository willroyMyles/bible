import { test } from '@japa/runner'
import env from '#start/env'
import type { SearchResponse } from '../../shared/global_search.js'
import { mockEsv } from '../helpers/esv.js'

test('ESV uses authenticated bounded requests, retains verse gaps and never caches responses', async ({
  assert,
  cleanup,
}) => {
  const calls: { url: URL; authorization: string | null }[] = []
  cleanup(
    mockEsv(true, (url, init) => {
      calls.push({ url, authorization: new Headers(init?.headers).get('Authorization') })
      if (calls.length === 2) return new Response('private upstream details', { status: 429 })
      if (calls.length === 3) return Response.json({ passages: ['malformed'] })
      return Response.json({ passages: ['[16] First sample. [18] Second sample. (ESV)'] })
    })
  )
  const base = `http://${env.get('HOST')}:${env.get('PORT')}/bible/chapter?translation=esv&`
  for (const query of [
    'book=unknown&chapter=1',
    'book=john&chapter=22',
    'book=john&chapter=3&verse=37',
    'book=john&chapter=3&verse[]=1',
  ]) {
    const invalid = await fetch(base + query)
    assert.equal(invalid.status, 404)
  }
  assert.lengthOf(calls, 0)
  const response = await fetch(base + 'book=john&chapter=3')
  assert.equal(response.status, 200)
  assert.include(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), {
    introduction: '',
    verseDetails: [
      { number: 16, text: 'First sample.' },
      { number: 18, text: 'Second sample.' },
    ],
  })
  assert.equal(calls[0].url.searchParams.get('q'), 'John 3')
  assert.equal(calls[0].authorization, 'Token test-only-key')
  assert.notInclude(calls[0].url.href, 'test-only-key')
  for (const query of ['book=john&chapter=3', 'book=jude&chapter=1&verse=24']) {
    const failed = await fetch(base + query)
    assert.equal(failed.status, 503)
    assert.deepEqual(await failed.json(), { message: 'The ESV is unavailable right now.' })
  }
  assert.equal(calls[2].url.searchParams.get('q'), 'Jude 1:19-25')
})

test('ESV passage jumps retain the translation and full-text searches use the bundled KJV', async ({
  assert,
  cleanup,
}) => {
  cleanup(mockEsv(true))
  const base = `http://${env.get('HOST')}:${env.get('PORT')}/search?translation=esv&q=`
  const jump = await fetch(base + 'John%203%3A16-18')
  const results = (await jump.json()) as SearchResponse
  assert.include(results.groups[0].results[0].href, 'translation=esv&verse=16&endVerse=18')
  const text = await fetch(base + 'For%20God%20so%20loved%20the%20world')
  const matches = (await text.json()) as SearchResponse
  const scripture = matches.groups.find((group) => group.label.includes('KJV'))
  assert.include(scripture?.results[0].href, 'translation=kjv')
})
