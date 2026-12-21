import { test } from '@japa/runner'
import { mockEsv } from '../helpers/esv.js'

test('without a key the reader links the active range directly to ESV.org', async ({
  browserContext,
  assert,
  cleanup,
}) => {
  cleanup(mockEsv(false))
  const page = await browserContext.visit('/bible?book=1-john&chapter=2&verse=3&endVerse=5')
  await page.setViewportSize({ width: 390, height: 844 })
  const link = page.getByRole('link', { name: /English Standard Version on ESV.org/ })
  assert.equal(await link.getAttribute('href'), 'https://www.esv.org/1+John+2:3-5/')
  assert.equal(await link.getAttribute('target'), '_blank')
  await page.screenshot({ path: 'tmp/esv-mobile-link.png' })
  assert.equal(await page.locator('#reader-translation option[value=esv]').count(), 0)
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
})

test('online ESV preserves ranges, handles errors and switches back to a bundled translation', async ({
  browserContext,
  assert,
  cleanup,
}) => {
  let calls = 0
  cleanup(
    mockEsv(true, () => {
      calls++
      if (calls === 1) return new Response(null, { status: 503 })
      return Response.json({ passages: ['[16] Sample verse. [17] Another sample. (ESV)'] })
    })
  )
  const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16&endVerse=17')
  const picker = page.getByLabel('Translation', { exact: true })
  await picker.selectOption('esv')
  await page.waitForURL(/translation=esv&verse=16&endVerse=17/)
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByText('Sample verse.', { exact: false }).waitFor()
  assert.equal(await page.locator('.bible-verse--highlighted').count(), 2)
  await page.screenshot({ path: 'tmp/esv-online.png' })
  assert.notInclude(await page.content(), 'test-only-key')
  assert.notInclude(await page.evaluate<string>('JSON.stringify(history.state)'), 'Sample verse.')
  assert.notInclude(await page.evaluate<string>('JSON.stringify(localStorage)'), 'Sample verse.')
  assert.equal(
    await page.getByRole('link', { name: /Read on ESV.org/ }).getAttribute('href'),
    'https://www.esv.org/John+3:16-17/'
  )
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await picker.selectOption('web')
  await page.waitForURL(/translation=web&verse=16&endVerse=17/)
  await page.locator('#verse-16').waitFor()
  await picker.selectOption('esv')
  await page.getByRole('link', { name: 'Next chapter: John 4' }).click()
  await page.waitForURL(/chapter=4&translation=esv/)
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
}).timeout(30000)
