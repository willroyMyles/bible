import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { openBiblePlaces } from '../../app/data/openbible_geocoding.js'
import { readReference } from '#services/bible_reader'
import { atlasContext, matchesContext } from '#services/study_atlas'
import { candidateLabel } from '../../shared/openbible_geocoding.js'

test('OpenBible import preserves identities, uncertainty, axis order, and KJV references', ({
  assert,
}) => {
  assert.lengthOf(openBiblePlaces, 1342)
  assert.equal(new Set(openBiblePlaces.map((place) => place.id)).size, 1342)
  assert.lengthOf(
    openBiblePlaces.filter((place) => place.candidates.length),
    1335
  )
  const rome = openBiblePlaces.find((place) => place.name === 'Rome')!
  assert.deepEqual(rome.candidates[0].coordinates, [41.8922, 12.4852])
  assert.equal(candidateLabel(rome.candidates[0]), 'High-confidence identification')
  const sinai = openBiblePlaces.find((place) => place.name === 'Mount Sinai')!
  assert.lengthOf(sinai.candidates, 14)
  assert.equal(candidateLabel(sinai.candidates[0]), 'Uncertain identification')
  const jerusalem = openBiblePlaces.find((place) => place.name === 'Jerusalem')!
  assert.include(jerusalem.references, 'Acts 4:6')
  assert.notInclude(jerusalem.references, 'Acts 4:5')
  for (const place of openBiblePlaces) {
    for (const reference of place.references) assert.isNotNull(readReference(reference), reference)
    for (const [index, candidate] of place.candidates.entries()) {
      assert.isTrue(candidate.coordinates.every(Number.isFinite))
      assert.isAtMost(Math.abs(candidate.coordinates[0]), 90)
      assert.isAtMost(Math.abs(candidate.coordinates[1]), 180)
      // Upstream retains negative scores for identifications with evidence against them.
      assert.isTrue(Number.isFinite(candidate.score))
      if (index) assert.isAtMost(candidate.score, place.candidates[index - 1].score)
    }
  }
})

test('OpenBible layer respects atlas search and KJV passage scope and only ships on map views', async ({
  assert,
}) => {
  const get = async (query: string) => {
    const response = await fetch(`http://${env.get('HOST')}:${env.get('PORT')}/atlas?${query}`, {
      headers: {
        'X-Inertia': 'true',
        'X-Inertia-Version': String(app.config.get('inertia.assetsVersion') ?? '1'),
        'Accept': 'application/json',
      },
    })
    assert.equal(response.status, 200)
    return ((await response.json()) as any).props
  }
  const entries = await get('view=entries')
  assert.deepEqual(entries.openBiblePlaces, [])
  const rome = await get('view=map&search=Rome')
  assert.deepEqual(
    rome.openBiblePlaces.map((place: any) => place.name),
    ['Rome']
  )
  const passage = await get('view=map&passage=Luke%202&scope=passage')
  assert.isAbove(passage.openBiblePlaces.length, 0)
  assert.isTrue(
    passage.openBiblePlaces.every((place: any) =>
      matchesContext(place.references, atlasContext('Luke 2'))
    )
  )
  const empty = await get('view=map&search=zz-no-biblical-place')
  assert.deepEqual(empty.openBiblePlaces, [])
})
