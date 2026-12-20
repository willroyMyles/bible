import { test } from '@japa/runner'
import env from '#start/env'
import type { PassageAnalysis } from '../../shared/passage_analysis.js'

test('public analysis endpoint serves the requested range and validates input', async ({
  assert,
}) => {
  const base = `http://${env.get('HOST')}:${env.get('PORT')}`
  const response = await fetch(`${base}/bible/analysis?book=john&chapter=3&start=16&end=18`)
  assert.equal(response.status, 200)
  const body = (await response.json()) as PassageAnalysis
  assert.equal(body.reference, 'John 3:16–18')
  assert.include(body.bookContext.audience, 'believe')
  assert.isAbove(body.notes.length, 0)
  assert.include(body.setting!.where, 'Jerusalem')
  const invalid = await fetch(`${base}/bible/analysis?book=john&chapter=3&start=37&end=37`)
  const missing = await fetch(`${base}/bible/analysis?book=john&chapter=3`)
  assert.equal(invalid.status, 404)
  assert.equal(missing.status, 404)
})
