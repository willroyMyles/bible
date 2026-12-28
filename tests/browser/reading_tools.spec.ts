import { test } from '@japa/runner'
import { scriptureSelection } from '../helpers/scripture_selection.js'

test('saved ranges and whole chapters survive reloads, rename and queue reorder without marking verses', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=bsb')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const saved = page.getByText('Study saved in this browser', { exact: true })
  const dialog = page.getByRole('dialog', { name: 'Save for later' })
  await saved.waitFor()
  await page.locator('#verse-16').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(16, 0, 18, 4))
  await button('Save selected scripture for later').click()
  await dialog.getByLabel('Bookmark name').fill('Morning')
  await button('Add bookmark').click()
  await button('Rename John 3:16–18').click()
  await dialog.getByLabel('Edit bookmark name').fill('Evening')
  await button('Save name').click()
  await button('Reading queue').click()
  await button('Add to queue').click()
  await dialog.getByLabel('Whole chapter').check()
  await button('Add to queue').click()
  await button('Move John 3 up').click()
  await page.keyboard.press('Escape')
  await saved.waitFor()
  assert.equal(
    await page.getByRole('link', { name: 'John 3', exact: true }).getAttribute('aria-description'),
    'Unread'
  )
  await page.goto('/dashboard')
  await button('Reading').click()
  const entry = page.locator('.reading-entries a').first()
  assert.include(await entry.innerText(), 'Evening')
  await button('Reading queue').click()
  assert.equal(
    await entry.getAttribute('href'),
    '/bible?book=john&chapter=3&translation=bsb&queue=1'
  )
  await button('Remove John 3').click()
  assert.include(await entry.getAttribute('href'), 'verse=16&endVerse=18')
  await entry.click()
  await page.locator('#verse-18.bible-verse--highlighted').waitFor()
  await saved.waitFor()
  await button('Bookmarks and reading queue').click()
  await button('Reading queue').click()
  assert.equal(await page.locator('.reading-entries a').count(), 1)
  await page.keyboard.press('Escape')
  await button('Mark read & finish queue').click()
  await saved.waitFor()
  assert.equal(
    await page.getByRole('link', { name: 'John 3', exact: true }).getAttribute('aria-description'),
    '3 of 36 verses read'
  )
}).timeout(30000)

test('parallel verses align across omissions and reading pace controls the chapter estimate', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=acts&chapter=8&translation=kjv')
  const select = page.getByLabel('Parallel translation', { exact: true })
  await select.selectOption('rv')
  await page.locator('#verse-37 .parallel-text em').waitFor()
  assert.include(await page.locator('#verse-38 .parallel-text').innerText(), 'RV 38')
  const estimate = page.locator('.bible-reading__header span[title]')
  const before = await estimate.innerText()
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Reading pace').selectOption('100')
  await page.keyboard.press('Escape')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.reload()
  await page.locator('#verse-37 .parallel-text em').waitFor()
  assert.notEqual(await estimate.innerText(), before)
  await page.setViewportSize({ width: 375, height: 812 })
  assert.isTrue(
    await page.evaluate<boolean>(
      "document.documentElement.scrollWidth<=innerWidth && document.querySelector('#verse-38 .parallel-text').getBoundingClientRect().top >= document.querySelector('#verse-38 .reading-primary').getBoundingClientRect().bottom-1"
    )
  )
  await page.getByLabel('Translation', { exact: true }).selectOption('rv')
  await page.waitForURL(/translation=rv/)
  await page.getByText('Verse 37 omitted in RV').waitFor()
  const close = page.getByRole('button', { name: 'Close split view' })
  assert.equal(await close.innerText(), 'KJV')
  await close.click()
  await page.locator('.parallel-text').first().waitFor({ state: 'hidden' })
  await select.waitFor()
  await page.reload()
  await select.waitFor()
  assert.equal(await page.locator('.parallel-text').count(), 0)
}).timeout(30000)

test('chapter map filters by translation and chronological navigation follows the plan', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=1&translation=kjv')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Mark as read').click()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.goto('/dashboard')
  await button('Reading').click()
  const cells = page.locator('.coverage-cells a')
  await cells.first().waitFor()
  assert.equal(await cells.count(), 1189)
  await page.getByLabel('Chapter status').selectOption('complete')
  assert.equal(await cells.count(), 1)
  await page.getByLabel('Coverage translation').selectOption('bsb')
  assert.equal(await cells.count(), 0)
  await page.getByLabel('Coverage translation').selectOption('kjv')
  await button('Chronological Bible').click()
  await page.getByRole('link', { name: 'Continue · Genesis 2' }).waitFor()
  await page.getByRole('link', { name: /Genesis 11 · 0 of/ }).click()
  await page.getByRole('button', { name: 'Next chapter: Job 1' }).click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.waitForURL(/book=job&chapter=1&translation=kjv&plan=chronological/)
  await page.getByRole('link', { name: 'Previous chapter: Genesis 11' }).waitFor()
  await page.getByRole('link', { name: 'Chronological Bible' }).click()
  await page.getByRole('heading', { name: 'Read by era' }).waitFor()
}).timeout(30000)

test('queueing from a verse number or selection preserves drafts and reading progress', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=kjv')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const saved = page.getByText('Study saved in this browser', { exact: true })
  await saved.waitFor()
  await button('Annotate John 3:16').click()
  await page.getByLabel('Verse note').fill('Draft')
  await button('Add to queue').click()
  await button('Already queued').waitFor()
  assert.isTrue(await button('Already queued').isDisabled())
  assert.equal(await page.getByLabel('Verse note').inputValue(), 'Draft')
  await button('Collapse study pane').click()
  await page.locator('#study-pane-content').waitFor({ state: 'hidden' })
  await page.locator('#verse-18').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(18, 0, 19, 8))
  await button('Add to queue').click()
  await saved.waitFor()
  await page.reload()
  await saved.waitFor()
  assert.equal(
    await page.locator('.bible-chapters a[aria-current]').getAttribute('aria-description'),
    'Unread'
  )
  await button('Bookmarks and reading queue').click()
  await button('Reading queue').click()
  const entries = page.locator('.reading-entries a strong')
  await entries.first().waitFor()
  assert.deepEqual(await entries.allTextContents(), ['John 3:16', 'John 3:18–19'])
})

test('Next passage completes partial progress without marking the following passage', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=kjv')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const progress = page.locator('.bible-chapters a[aria-current]')
  await button('Reading settings').click()
  await page.getByLabel('Reading layout').selectOption('passage')
  await button('Close reading settings').click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.evaluate(scriptureSelection(1, 0, 1, 5))
  await button('Mark selected scripture as read').click()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  assert.equal(await progress.getAttribute('aria-description'), '1 of 36 verses read')
  await button('Next passage').click()
  await button('Mark passage read').waitFor()
  await button('Previous passage').click()
  await button('Mark passage unread').waitFor()
  assert.equal(await progress.getAttribute('aria-description'), '21 of 36 verses read')
})
