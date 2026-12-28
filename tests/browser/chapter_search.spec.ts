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
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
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
  await page.getByRole('button', { name: 'Strong’s word study', exact: true }).click()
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
    // Wait for the responsive reader to finish switching panes, then measure
    // both controls in the same frame. A late header resize moves both.
    await page.waitForFunction(`()=>{
      const version=document.querySelector('#reader-translation')?.getBoundingClientRect()
      const input=document.querySelector('.study-chapter-search input')?.getBoundingClientRect()
      return version?.width && input?.width && (innerWidth===320?input.y>=version.bottom:Math.abs(input.y-version.y)<=1)
    }`)
    const [translation, input] = await page.evaluate<
      { x: number; y: number; width: number; height: number }[]
    >(
      `['#reader-translation','.study-chapter-search input'].map(selector=>document.querySelector(selector).getBoundingClientRect().toJSON())`
    )
    assert.isNotNull(translation)
    assert.isNotNull(input)
    if (width === 320) {
      // The parallel, bookmark and queue controls leave a full second row for search.
      assert.isAtLeast(input!.y, translation!.y + translation!.height)
      assert.isAbove(input!.width, translation!.width)
    } else {
      assert.approximately(input!.y, translation!.y, 1)
      assert.isAbove(input!.x, translation!.x)
    }
  }
  await search.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'tmp/chapter-search-mobile.png' })
  await search.press('Escape')
  assert.equal(await search.inputValue(), '')
  await search.fill('world')
  await page.getByRole('button', { name: 'Next chapter: John 4', exact: true }).click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  assert.equal(await search.inputValue(), '')
  assert.equal(await page.locator('.study-verse').count(), 54)
})
