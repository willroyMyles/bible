import { randomUUID } from 'node:crypto'
import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { parseNames, saveNames } from '#services/bible_names'

test('Names navigation, search, pagination, and responsive layout', async ({
  browserContext,
  assert,
  cleanup,
}) => {
  const run = randomUUID()
  const records = Array.from({ length: 51 }, (_, index) => ({
    id: `${run}-${index}`,
    name: `QA ${run} ${String(index).padStart(2, '0')}`,
    category: 'person',
    testament: 'both',
    description: 'Temporary verification record',
    gender: 'male',
    verseCount: 2,
    refs: ['Exodus 4:14', 'Hebrews 9:4'],
  }))
  const keys = parseNames(records).map((record) => record.source_key)
  cleanup(async () => {
    await db.connection('names').from('bible_names').whereIn('source_key', keys).delete()
  })
  await saveNames({ meta: { translation: 'KJV', total: records.length }, names: records })
  const page = await browserContext.visit('/dashboard')
  await page.getByRole('link', { name: 'Names', exact: true }).click()
  await page.getByRole('heading', { name: 'Names', exact: true }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Import JSON' }).count(), 0)
  assert.isTrue(await page.getByRole('button', { name: 'Sync names' }).isVisible())
  await page.getByRole('searchbox').fill(run)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByText('1–50 of 51 matches', { exact: true }).waitFor()
  await page.getByRole('columnheader', { name: 'Description', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByText('51–51 of 51 matches', { exact: true }).waitFor()
  assert.isTrue(await page.getByRole('button', { name: 'Next', exact: true }).isDisabled())
  await page.getByText('2 references', { exact: true }).click()
  await page
    .getByRole('list', { name: 'Bible references' })
    .getByText('Hebrews 9:4', { exact: true })
    .waitFor()
  const reference = page.getByRole('link', { name: 'Exodus 4:14', exact: true })
  await reference.click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('heading', { name: 'Exodus 4', exact: true }).waitFor()
  assert.equal(await modal.locator('.bible-verses p').count(), 31)
  assert.include(await modal.locator('[aria-current="location"]').innerText(), 'Aaron')
  assert.isTrue(
    await page.evaluate<boolean>(
      `document.activeElement?.getAttribute('aria-label') === 'Close chapter'`
    )
  )
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  assert.isTrue(
    await page.evaluate<boolean>(`document.activeElement?.textContent?.trim() === 'Exodus 4:14'`)
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('link', { name: 'Hebrews 9:4', exact: true }).click()
  await modal.getByRole('heading', { name: 'Hebrews 9', exact: true }).waitFor()
  assert.equal(await modal.locator('.bible-verses p').count(), 28)
  assert.isTrue(
    await page.evaluate<boolean>(
      `document.querySelector('dialog [aria-current="location"]').getBoundingClientRect().top > 0 && document.querySelector('dialog [aria-current="location"]').getBoundingClientRect().bottom < window.innerHeight`
    )
  )
  await page.screenshot({ path: 'tmp/names-reference-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/names-reference-desktop.png', fullPage: true })
  await modal.getByRole('link', { name: 'Open in Bible reader' }).click()
  await page.getByRole('heading', { name: 'Hebrews 9', exact: true }).waitFor()
  assert.isTrue(
    await page.evaluate<boolean>(
      `document.getElementById('verse-4').getBoundingClientRect().top >= 0 && document.getElementById('verse-4').getBoundingClientRect().top < window.innerHeight`
    )
  )
  await page.goBack()
  await page.reload()
  await page.getByRole('rowheader', { name: new RegExp(records[50].name) }).waitFor()
  await page.getByRole('searchbox').fill(`missing-${run}`)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('heading', { name: 'No matching names' }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(await page.getByRole('link', { name: 'Names', exact: true }).isVisible())
  assert.isTrue(await page.getByRole('searchbox').isVisible())
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
})

test('Names displays sourced meanings, searches them, and keeps the table scrollable on mobile', async ({
  browserContext,
  assert,
  cleanup,
}) => {
  const run = randomUUID()
  const record = { id: run, name: 'Abed-nego', category: 'person', description: run }
  const key = parseNames([record])[0].source_key
  cleanup(async () => {
    await db.connection('names').from('bible_names').where('source_key', key).delete()
  })
  await saveNames([record])
  const page = await browserContext.visit(`/names?search=${run}`)
  await page.getByRole('columnheader', { name: 'Meaning', exact: true }).waitFor()
  await page.getByRole('cell').filter({ hasText: 'Servant of Nebo.' }).waitFor()
  const row = page.getByRole('row').filter({ hasText: run })
  assert.equal(
    await row.getByRole('link', { name: 'Behind the Name', exact: true }).getAttribute('href'),
    'https://www.behindthename.com/name/abednego'
  )
  await page.getByRole('searchbox').fill('Servant of Nebo')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.waitForURL(/search=Servant(?:%20|\+)of(?:%20|\+)Nebo/)
  await row.waitFor()
  await page.reload()
  await row.waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/names-meanings-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/names-meanings-desktop.png', fullPage: true })
})
