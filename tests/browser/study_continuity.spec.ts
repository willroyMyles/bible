import { test } from '@japa/runner'
test('reader keeps a range through translation, dashboard, atlas and a fresh visit', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 1440, height: 900 })
  const jump = page.getByLabel('Jump to passage', { exact: true })
  await jump.fill('John 3:16-18')
  await jump.press('Enter')
  await page.waitForURL(/verse=16&endVerse=18/)
  await page.getByLabel('Translation', { exact: true }).selectOption('webu')
  await page.waitForURL(/translation=webu&verse=16&endVerse=18/)
  await page.locator('.bible-study-atlas summary').click()
  await page.getByText('Open study atlas for this passage').click()
  const back = page.locator('.atlas-context a')
  assert.include(await back.getAttribute('href'), 'translation=webu')
  await back.click()
  await page.locator('#verse-16').waitFor()
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await page.getByRole('link', { name: /Continue reading/ }).click()
  await page.waitForURL(/translation=webu&verse=16&endVerse=18/)
  await page.goto('/bible')
  await page.waitForURL(/translation=webu&verse=16&endVerse=18/)
  await page.getByRole('link', { name: 'Cross References', exact: true }).click()
  await page.getByRole('link', { name: 'Graph', exact: true }).click()
  const graph = page.url()
  await page.evaluate('localStorage.clear()')
  await page.goto(graph)
  await page.getByRole('link', { name: /Return to John 3:16.*18/ }).click()
  await page.waitForURL(/translation=webu&verse=16&endVerse=18/)
  await page.goto('/bible?reference=Acts%208%3A37')
  await page.getByRole('link', { name: 'Open in KJV' }).click()
  await page.locator('#verse-37').waitFor()
}).timeout(30000)

test('mobile opens directly on Scripture and a notebook page survives a round trip', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('link', { name: 'Read the Bible', exact: true }).click()
  const verse = await page.locator('#verse-1').boundingBox()
  assert.isBelow(verse!.y + verse!.height, 844)
  await page.getByRole('button', { name: 'Global notebook' }).click()
  await page.getByRole('button', { name: 'New page from here' }).click()
  await page.getByLabel('Page title', { exact: true }).fill('Morning reflection')
  await page.getByText('Saved', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'All notes', exact: true }).click()
  await page.getByRole('link', { name: 'Morning reflection' }).click()
  await page.waitForURL(/tab=pages&note=/)
  await page.reload()
  await page.getByLabel('Page title', { exact: true }).waitFor()
  assert.equal(
    await page.getByLabel('Page title', { exact: true }).inputValue(),
    'Morning reflection'
  )
  await page.getByRole('tab', { name: 'Backup' }).click()
  await page.waitForURL(/tab=backup/)
  await page.reload()
  await page.getByRole('button', { name: 'Export JSON backup' }).waitFor()
}).timeout(30000)
