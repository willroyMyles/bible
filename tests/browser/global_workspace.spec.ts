import { test } from '@japa/runner'

test('global notebook saves, organizes and finds pages across tabs and reloads', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/reference')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('button', { name: 'Global notebook', exact: true }).click()
  const drawer = page.getByRole('complementary', { name: 'Global notebook' })
  await drawer.getByRole('button', { name: 'New page from here' }).click()
  await drawer.getByLabel('Page title', { exact: true }).fill('Connected faith study')
  await drawer
    .getByLabel('Notes', { exact: true })
    .fill('Follow this thought across the whole library.')
  await drawer.getByLabel('Tags', { exact: false }).fill('Faith, Sunday')
  await drawer.getByRole('button', { name: 'blue page', exact: true }).click()
  await drawer.getByText('Saved', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Collapse navigation', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Bible', exact: true })
    .click()
  assert.equal(
    await drawer.getByLabel('Page title', { exact: true }).inputValue(),
    'Connected faith study'
  )
  await drawer.getByRole('button', { name: 'All pages', exact: true }).click()
  await drawer.getByLabel('Filter notebook by tag').selectOption('Sunday')
  await drawer.getByLabel('Filter notebook by color').selectOption('blue')
  await drawer.getByRole('button', { name: /Connected faith study/ }).waitFor()
  await page.screenshot({ path: 'tmp/global-workspace-desktop.png' })
  await page.reload()
  await page.getByRole('button', { name: 'Expand navigation', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Global notebook', exact: true }).click()
  await drawer.getByRole('button', { name: /Connected faith study/ }).click()
  await page.screenshot({ path: 'tmp/global-notebook-editor.png' })
  assert.equal(
    await drawer.getByLabel('Notes', { exact: true }).inputValue(),
    'Follow this thought across the whole library.'
  )
  await page.getByRole('button', { name: 'Close global notebook' }).click()
  const search = page.getByRole('combobox', { name: 'Search all tabs or jump to a verse' })
  await search.fill('Connected faith study')
  await page.getByRole('option', { name: /Connected faith study/ }).click()
  await drawer.getByLabel('Page title', { exact: true }).waitFor()
  assert.equal(
    await drawer.getByLabel('Page title', { exact: true }).inputValue(),
    'Connected faith study'
  )
}).timeout(60000)

test('master search navigates verse ranges and has loading, empty and keyboard states', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/dashboard')
  const search = page.getByRole('combobox', { name: 'Search all tabs or jump to a verse' })
  await search.fill('John 3:16–18')
  await page
    .getByRole('group', { name: 'Jump to passage', exact: true })
    .getByRole('option')
    .waitFor()
  await search.press('Enter')
  await page.waitForURL(/book=john&chapter=3&translation=kjv&verse=16&endVerse=18/)
  await page.locator('#verse-16').waitFor()
  await search.fill('zzzzzzzznonexistent')
  await page.getByText(/No results for/).waitFor()
  await search.press('Escape')
  assert.equal(await search.getAttribute('aria-expanded'), 'false')
  await search.fill('Abraham')
  await page.getByRole('group', { name: 'Family tree', exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/global-search-desktop.png' })
  await page
    .getByRole('group', { name: 'Family tree', exact: true })
    .getByRole('option')
    .first()
    .click()
  await page.waitForURL(/family-tree\?person=/)
}).timeout(60000)

test('top bar remains fixed and workspace fits desktop and narrow screens', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/reference')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.evaluate('window.scrollTo(0, 600)')
  assert.equal((await page.locator('.header--bar').boundingBox())!.y, 0)
  await page.getByRole('button', { name: 'Global notebook', exact: true }).click()
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'),
      `overflow at ${width}`
    )
    const box = (await page.getByRole('complementary', { name: 'Global notebook' }).boundingBox())!
    assert.isAtLeast(box.x, 0)
    assert.isAtMost(box.x + box.width, width)
  }
  await page.screenshot({ path: 'tmp/global-notebook-mobile.png' })
  await page.getByRole('button', { name: 'Close global notebook' }).click()
  await page.getByRole('button', { name: 'Collapse navigation', exact: true }).click()
  assert.isFalse(await page.getByRole('navigation', { name: 'Main navigation' }).isVisible())
  const search = page.getByRole('combobox', { name: 'Search all tabs or jump to a verse' })
  await search.fill('faith')
  await page.getByRole('group', { name: 'Topics', exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/global-search-mobile.png' })
}).timeout(60000)
