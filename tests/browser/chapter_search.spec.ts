import { test } from '@japa/runner'

test('chapter search includes verses outside the current passage and resets for a translation', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Reading layout').selectOption('passage')
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  const count = await page.locator('.study-verse').count()
  assert.isFalse(await page.locator('#verse-29').isVisible())
  const search = page.getByRole('searchbox', { name: 'Search chapter' })
  await search.fill('bridegroom')
  await page.locator('#verse-29').waitFor()
  assert.equal(await page.locator('.study-verse').count(), 1)
  assert.equal(await page.locator('mark.study-search-match').count(), 3)
  await page.getByRole('button', { name: 'Clear chapter search' }).click()
  assert.equal(await page.locator('.study-verse').count(), count)
  assert.isFalse(await page.locator('#verse-29').isVisible())
  await search.fill('bridegroom')
  await page.getByLabel('Translation', { exact: true }).selectOption('lsv')
  await page.waitForURL(/translation=lsv/)
  assert.equal(await search.inputValue(), '')
  assert.equal(await page.locator('mark.study-search-match').count(), 0)
})

test('chapter search finds whole words, clears, resets on navigation, and fits mobile', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  const search = page.getByRole('searchbox', { name: 'Search chapter' })
  await search.fill('WORLD')
  await page.getByRole('status').filter({ hasText: 'matches in' }).waitFor()
  assert.equal(await page.locator('.study-verse').count(), 3)
  assert.equal(await page.locator('mark.study-search-match').count(), 5)
  await page.getByLabel('Strong’s word study').check()
  assert.equal(await page.locator('mark.study-search-match').count(), 5)
  await search.fill('love')
  await page.getByText('No matching words in John 3', { exact: true }).waitFor()
  assert.equal(await page.locator('.study-verse').count(), 0)
  await search.fill('[')
  assert.equal(await page.locator('.study-verse').count(), 0)
  await page.getByRole('button', { name: 'Clear chapter search' }).click()
  assert.equal(await search.inputValue(), '')
  assert.equal(await page.locator('.study-verse').count(), 36)
  await search.fill('world')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/chapter-search-desktop.png' })
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
    )
    const translation = await page.getByLabel('Translation', { exact: true }).boundingBox()
    const input = await search.boundingBox()
    assert.isNotNull(translation)
    assert.isNotNull(input)
    assert.approximately(input!.y, translation!.y, 1)
    assert.isAbove(input!.x, translation!.x)
  }
  await search.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'tmp/chapter-search-mobile.png' })
  await search.press('Escape')
  assert.equal(await search.inputValue(), '')
  await search.fill('world')
  await page.getByRole('link', { name: 'Next chapter: John 4', exact: true }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  assert.equal(await search.inputValue(), '')
  assert.equal(await page.locator('.study-verse').count(), 54)
})
