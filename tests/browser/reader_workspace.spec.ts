import { test } from '@japa/runner'

test('reader resumes its position, translation and study tab across navigation', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=asv')
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.getByRole('tab', { name: 'Online resources', exact: true }).click()
  await page.locator('.bible-books').getByRole('button', { name: 'Collapse books panel' }).click()
  await page
    .locator('.study-reader-toolbar')
    .getByRole('button', { name: 'Expand books panel' })
    .waitFor()
  await page.locator('.bible-books').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.study-version > span').innerText(), 'ASV')
  assert.include(
    await page.locator('#reader-translation option:checked').textContent(),
    'American Standard Version'
  )
  assert.isFalse(await page.getByText('Search chapter', { exact: true }).isVisible())
  // Capture an offset within the chapter, not just the selected chapter URL.
  await page.evaluate(`document.querySelector('#verse-16').scrollIntoView({ block: 'center' })`)
  await page.waitForFunction(
    `JSON.parse(localStorage.getItem('bible-reader:position:john:3:asv'))?.verse > 1`
  )
  const before = await page.evaluate<number>(
    `document.querySelector('#verse-16').getBoundingClientRect().top`
  )
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor({ state: 'hidden' })
  await page.getByRole('link', { name: 'Bible', exact: true }).click()
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  await page.waitForFunction(
    `Math.abs(document.querySelector('#verse-16')?.getBoundingClientRect().top - ${before} ) < 3`
  )
  assert.equal(await page.getByLabel('Translation', { exact: true }).inputValue(), 'asv')
  assert.equal(
    await page
      .getByRole('tab', { name: 'Online resources', exact: true })
      .getAttribute('aria-selected'),
    'true'
  )
  await page.getByRole('button', { name: 'Expand books panel' }).waitFor()
  await page.getByRole('button', { name: 'Next chapter: John 4', exact: true }).click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  assert.equal(
    await page
      .getByRole('tab', { name: 'Online resources', exact: true })
      .getAttribute('aria-selected'),
    'true'
  )
  assert.equal(await page.getByLabel('Translation', { exact: true }).inputValue(), 'asv')
  // A passage link without a translation must honor the selected version too.
  await page.goto('/bible?book=psalms&chapter=23&verse=3')
  await page.getByRole('heading', { name: 'Psalms 23', exact: true }).waitFor()
  assert.equal(await page.getByLabel('Translation', { exact: true }).inputValue(), 'asv')
  assert.equal(
    await page
      .getByRole('tab', { name: 'Online resources', exact: true })
      .getAttribute('aria-selected'),
    'true'
  )
  await page.screenshot({ path: 'tmp/reader-workspace-desktop.png' })
})

test('settings can hide every study tab and restore them, with charcoal dark mode and mobile collapse', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).click()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('heading', { name: 'Reader study tabs' }).waitFor()
  const settings = page.getByRole('region', { name: 'Reader study tabs' })
  await settings.getByLabel('Sermon notes', { exact: true }).uncheck()
  await page.getByRole('link', { name: 'Bible', exact: true }).click()
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).waitFor({ state: 'hidden' })
  assert.equal(await page.getByRole('tab', { name: 'Sermon notes', exact: true }).count(), 0)
  assert.equal(await page.getByRole('tab', { selected: true }).count(), 1)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await settings.waitFor()
  for (const checkbox of await settings.getByRole('checkbox').all()) await checkbox.uncheck()
  await settings.getByText('Saved in this browser.', { exact: true }).waitFor()
  await page.reload()
  await settings.waitFor()
  await settings.getByRole('checkbox').first().waitFor()
  assert.equal(await settings.getByRole('checkbox', { checked: true }).count(), 0)
  await page.getByRole('link', { name: 'Bible', exact: true }).click()
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  assert.isFalse(await page.getByRole('complementary', { name: 'Study pane' }).isVisible())
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await settings.getByLabel('Sermon notes', { exact: true }).check()
  await page.getByRole('link', { name: 'Bible', exact: true }).click()
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  assert.equal(
    await page.evaluate<string>('getComputedStyle(document.body).backgroundColor'),
    'rgb(51, 51, 51)'
  )
  assert.equal(
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Account', exact: true })
      .count(),
    0
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Collapse books panel' }).click()
  await page.locator('#bible-books-list').waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Expand books panel' }).click()
  assert.isTrue(await page.locator('#bible-books-list').isVisible())
  assert.isTrue(await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'))
  await page.screenshot({ path: 'tmp/reader-workspace-mobile-dark.png', fullPage: true })
})

test('opening and closing the mobile books drawer keeps the current verse in place', async ({
  browser,
  cleanup,
  assert,
}) => {
  const page = await browser.newPage({
    baseURL: `http://${process.env.HOST}:${process.env.PORT}`,
    viewport: { width: 390, height: 780 },
    isMobile: true,
    hasTouch: true,
  })
  cleanup(() => page.close())
  await page.goto('/bible?book=john&chapter=3&verse=16')
  await page.waitForFunction(
    "document.querySelector('#verse-16')?.getBoundingClientRect().top < 550"
  )
  const verse = page.locator('#verse-16')
  const y = (await verse.boundingBox())!.y
  await page.evaluate(`(() => {
    const target = document.querySelector('#verse-16 .study-verse-text')
    const touch = (clientX) => new Touch({identifier:1,target,clientX,clientY:350})
    target.dispatchEvent(new TouchEvent('touchstart', {bubbles:true,touches:[touch(58)]}))
    target.dispatchEvent(new TouchEvent('touchend', {bubbles:true,changedTouches:[touch(245)]}))
  })()`)
  await page.waitForFunction(
    "document.querySelector('.bible-books').getBoundingClientRect().top >= 59",
    undefined,
    { timeout: 3000 }
  )
  await page.getByRole('button', { name: 'Collapse books panel' }).tap()
  await page.locator('.bible-books').waitFor({ state: 'hidden' })
  await page.waitForFunction(
    `Math.abs(document.querySelector('#verse-16').getBoundingClientRect().top - ${y}) < 5`,
    undefined,
    { timeout: 3000 }
  )
  assert.closeTo((await verse.boundingBox())!.y, y, 5)
}).timeout(15000)
