import { test } from '@japa/runner'
import env from '#start/env'
import { helloaoResponse } from '../helpers/helloao.js'

test('resource routes validate inputs, return SDK content and keep local reading independent', async ({
  assert,
}) => {
  const original = globalThis.fetch
  globalThis.fetch = async (input, options) =>
    String(input).startsWith('https://bible.helloao.org/')
      ? helloaoResponse(String(input))
      : original(input, options)
  try {
    const base = `http://${env.get('HOST')}:${env.get('PORT')}`
    const catalog = await fetch(`${base}/bible/resources/catalog?kind=translation`)
    assert.equal(catalog.status, 200)
    const catalogData = (await catalog.json()) as { sources: unknown[] }
    assert.lengthOf(catalogData.sources, 2)
    for (const [kind, source] of [
      ['translation', 'BSB'],
      ['commentary', 'tyndale'],
      ['interlinear', 'bsb-interlinear'],
    ]) {
      const response = await fetch(
        `${base}/bible/resources/chapter?kind=${kind}&source=${source}&book=john&chapter=3`
      )
      assert.equal(response.status, 200)
      const resource = (await response.json()) as { kind: string }
      assert.equal(resource.kind, kind)
    }
    for (const query of [
      'kind=invalid',
      'kind[toString]=invalid&source=BSB&book=john&chapter=3',
      'kind=translation&source=../BSB&book=john&chapter=3',
      'kind=translation&source=BSB&book=john&chapter[]=3',
    ]) {
      const response = await fetch(`${base}/bible/resources/chapter?${query}`)
      assert.equal(response.status, 400)
    }
    const missing = await fetch(
      `${base}/bible/resources/chapter?kind=translation&source=BSB&book=genesis&chapter=1`
    )
    assert.equal(missing.status, 404)
    const local = await fetch(`${base}/bible/chapter?book=john&chapter=3`)
    assert.equal(local.status, 200)
    const localChapter = (await local.json()) as { verses: string[] }
    assert.lengthOf(localChapter.verses, 36)
  } finally {
    globalThis.fetch = original
  }
})
