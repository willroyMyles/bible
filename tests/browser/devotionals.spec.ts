import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { saveDevotionals } from '#services/devotionals'
import { parseImpactusPost } from '#services/impactus_parser'
import { impactusPost } from '../fixtures/impactus.js'

test('settings persist; previews support search, filters, pagination, and mobile layouts', async ({
  browserContext,
  assert,
  cleanup,
}) => {
  const settings = await db.from('devotional_settings').where('source', 'impactus').firstOrFail()
  cleanup(async () => {
    const rows = await db
      .from('devotionals')
      .whereBetween('source_id', [900100000, 900100012])
      .select('id')
    if (rows.length)
      await db
        .from('devotional_terms')
        .whereIn(
          'devotional_id',
          rows.map((row) => row.id)
        )
        .delete()
    await db.from('devotionals').whereBetween('source_id', [900100000, 900100012]).delete()
    await db.from('devotional_settings').where('source', 'impactus').update(settings)
  })
  await saveDevotionals(
    Array.from({ length: 13 }, (_, i) =>
      parseImpactusPost({
        ...impactusPost(900100000 + i),
        title: { rendered: `Browser devotional ${String(i).padStart(2, '0')}` },
      })
    )
  )
  const page = await browserContext.visit('/settings')
  page.on('pageerror', (error) => console.error('Devotional browser error:', error))
  await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor()
  await page.getByLabel('Results per page').selectOption('12')
  await page.getByLabel('Preview length').selectOption('160')
  await page.getByLabel('Show source images in previews').uncheck()
  await page.getByRole('button', { name: 'Save display settings' }).click()
  await page.getByText('Devotional display settings saved.', { exact: true }).waitFor()
  await page.reload()
  assert.equal(await page.getByLabel('Results per page').inputValue(), '12')
  assert.isFalse(await page.getByLabel('Show source images in previews').isChecked())
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/devotional-settings-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/devotional-settings-mobile.png', fullPage: true })
  await page.getByRole('link', { name: 'Browse devotionals', exact: true }).click()
  await page.getByRole('button', { name: 'Refresh latest 30' }).waitFor()
  await page.getByRole('searchbox', { name: 'Search devotionals' }).fill('Browser devotional')
  await page.getByLabel('Author').selectOption('900001')
  await page.getByLabel('Category').selectOption('900003')
  await page.getByRole('combobox', { name: 'Tag', exact: true }).selectOption('900004')
  await page.getByLabel('From date').fill('2026-11-10')
  await page.getByLabel('To date').fill('2026-11-10')
  await page.getByLabel('Sort by').selectOption('title')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByText('1–12 of 13', { exact: true }).waitFor()
  const refresh = page.locator('.devotional-refresh')
  assert.equal(await refresh.locator('[name=mode]').inputValue(), 'latest')
  const filters = new URLSearchParams(await refresh.locator('[name=libraryFilters]').inputValue())
  assert.equal(filters.get('search'), 'Browser devotional')
  assert.equal(filters.get('sort'), 'title')
  assert.equal(await page.getByRole('article').count(), 12)
  assert.equal(await page.locator('.devotional-preview-image').count(), 0)
  await page.getByRole('link', { name: 'Next', exact: true }).click()
  await page.getByText('13–13 of 13', { exact: true }).waitFor()
  await page.reload()
  await page.getByRole('heading', { name: 'Browser devotional 12' }).waitFor()
  const articleLink = page.getByRole('link', { name: 'Read full article on Impactus' })
  assert.equal(
    await articleLink.getAttribute('href'),
    'https://www.impactus.org/daily-devotional/test-devotional-900100012/'
  )
  assert.equal(await articleLink.getAttribute('target'), '_blank')
  await page.getByText('Scripture references', { exact: true }).click()
  await page.getByText('Scripture Reading: Joshua 1:1-9', { exact: true }).waitFor()
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/devotionals-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/devotionals-desktop.png', fullPage: true })
  await page.getByRole('searchbox').fill('zzNoDevotionalMatcheszz')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('heading', { name: 'No matching devotionals' }).waitFor()
  await page.getByRole('link', { name: 'Reset filters' }).click()
  await page.getByRole('heading', { name: 'Devotionals', exact: true }).waitFor()
})
