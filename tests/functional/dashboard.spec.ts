import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { dashboardLibrary } from '#services/dashboard'
import { readTranslation } from '#services/reader_translations'
import { translations } from '../../shared/reader_study.js'

test('dashboard inventory reflects actual bundled data and preserves translation verse gaps', async ({
  assert,
}) => {
  const library = await dashboardLibrary()
  assert.lengthOf(library.translations, translations.length)
  for (const code of ['rv', 'webu', 'wmb', 'wmbbe']) {
    assert.isTrue(library.translations.some((translation) => translation.code === code))
  }
  const kjv = library.translations.find((t) => t.code === 'kjv')!
  assert.equal(Object.keys(kjv.counts).length, 66)
  assert.equal(
    Object.values(kjv.counts)
      .flat()
      .reduce((n, c) => n + c, 0),
    31102
  )
  assert.equal(
    Object.values(kjv.counts).reduce((n, c) => n + c.length, 0),
    1189
  )
  assert.equal(
    library.groups.find((g) => g.title === 'Cross references & topics')!.metrics[0].value,
    344794
  )
  assert.equal(
    library.groups
      .find((g) => g.title === 'Original-language library')!
      .metrics.find((m) => m.label === 'Inline-aligned verses')!.value,
    30247
  )
  for (const translation of library.translations) {
    for (const [key, numbers] of Object.entries(translation.exceptions)) {
      const [book, chapter] = key.split(':')
      const loaded = await readTranslation(book, chapter, translation.code)
      assert.deepEqual(numbers, loaded!.verseNumbers)
      assert.equal(translation.counts[book][Number(chapter) - 1], numbers.length)
    }
  }
})

test('dashboard serves public inventory without any personal notebook or activity data', async ({
  assert,
}) => {
  const response = await fetch(`http://${env.get('HOST')}:${env.get('PORT')}/dashboard`, {
    headers: {
      'X-Inertia': 'true',
      'X-Inertia-Version': String(app.config.get('inertia.assetsVersion') ?? '1'),
      'Accept': 'application/json',
    },
  })
  assert.equal(response.status, 200)
  const page = (await response.json()) as { component: string; props: Record<string, unknown> }
  assert.equal(page.component, 'dashboard')
  assert.property(page.props, 'library')
  for (const key of ['user', 'history', 'annotations', 'activity', 'questions'])
    assert.notProperty(page.props, key)
})
