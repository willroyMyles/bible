import { test } from '@japa/runner'

test('the word guide keeps English, pairs Hebrew forms with readings and meanings, and opens definitions', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=1&translation=kjv')
  await page.setViewportSize({ width: 390, height: 844 })
  const guide = page.getByRole('button', { name: 'Hebrew guide' })
  const english = page.locator('#verse-1 .study-verse-text')
  const text = await english.innerText()
  await guide.click()
  const words = page.getByRole('group', { name: 'Word guide for Genesis 1:1', exact: true })
  await words.waitFor()
  assert.equal(await english.innerText(), text)
  const god = words.getByRole('button', { name: /God/ })
  assert.equal(await god.locator('[lang=he]').innerText(), 'אֱלֹהִ֑ים')
  assert.include(await god.innerText(), '’ĕ·lō·hîm')
  assert.equal(await words.locator('strong').nth(0).innerText(), 'In the beginning')
  assert.equal(await words.locator('strong').nth(1).innerText(), 'God')
  await words.getByText('Object marker').waitFor()
  assert.isTrue(await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'))
  await page.screenshot({ path: 'tmp/guide-mobile.png' })
  await god.click()
  await page.getByRole('region', { name: 'H430 dictionary entry' }).waitFor()
  await page.keyboard.press('Escape')
  await page.reload()
  await words.waitFor()
  await guide.click()
  await words.waitFor({ state: 'hidden' })
}).timeout(25000)

test('hold verse numbers, toggle exact verses, fill a range and annotate with a joined highlight', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=web')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  const number = (n: number) => page.locator(`#verse-${n} .verse-number`)
  const actions = page.getByRole('group', { name: 'Selected scripture actions' })
  await number(3).click({ delay: 600 })
  await actions.waitFor()
  assert.equal(await number(3).getAttribute('aria-pressed'), 'true')
  await number(1).click()
  await actions.getByText('2 selected', { exact: false }).waitFor()
  assert.equal(await number(2).getAttribute('aria-pressed'), 'false')
  await actions.getByRole('button', { name: 'Mark selected scripture as read' }).click()
  await actions.waitFor({ state: 'hidden' })
  const progress = page.locator('.bible-chapters a[aria-label="John 3"]')
  await page.locator('.bible-chapters a[aria-label="John 3"][data-read="partial"]').waitFor()
  assert.equal(await progress.getAttribute('aria-description'), '2 of 36 verses read')
  await number(1).click({ modifiers: ['Shift'] })
  await number(3).click()
  await actions.getByRole('button', { name: 'Fill range' }).click()
  await actions.getByRole('button', { name: 'Annotate selected scripture' }).click()
  const editor = page.getByRole('region', { name: 'Verse annotation' })
  assert.equal(await editor.getByLabel('Through verse').inputValue(), '3')
  await editor.getByRole('button', { name: 'Save annotation' }).click()
  await page.locator('#verse-3[data-mark="continued"]').waitFor()
  assert.isTrue(
    await page.evaluate<boolean>(`(() => {
    const first = document.querySelector('#verse-1 .verse-body')
    const next = document.querySelector('#verse-2 .verse-body')
    return getComputedStyle(first).display === 'block' && Math.abs(first.getBoundingClientRect().bottom - next.getBoundingClientRect().top) < 1
  })()`)
  )
  await page.screenshot({ path: 'tmp/reader-joined.png' })
  await number(2).click({ delay: 600 })
  await page.keyboard.press('Escape')
  await actions.waitFor({ state: 'hidden' })
  await number(2).click()
  await editor.getByText('Edit annotation').waitFor()
}).timeout(25000)

test('plain next chapter leaves partial progress intact', async ({ browserContext, assert }) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.locator('#verse-3 .verse-number').click({ modifiers: ['Shift'] })
  await page.getByRole('button', { name: 'Mark selected scripture as read' }).click()
  const next = page.getByRole('button', { name: 'Next chapter: John 4' })
  await next.click()
  await page.keyboard.press('Escape')
  assert.equal(await next.getAttribute('aria-expanded'), 'false')
  await next.click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  assert.equal(
    await page.locator('.bible-chapters a[aria-label="John 3"]').getAttribute('aria-description'),
    '1 of 36 verses read'
  )
}).timeout(20000)

test('notebook previews open the linked verses while a draft jump preserves edits on mobile', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=kjv')
  page.setDefaultTimeout(6000)
  await page.setViewportSize({ width: 390, height: 844 })
  const pane = page.locator('#study-tool-panel-qa')
  await page.locator('#verse-16 .verse-number').click()
  await pane.getByLabel('Verse note', { exact: true }).fill('An unsaved thought')
  await pane.locator('.study-annotation .notebook-passage').click()
  await page.locator('.study-reading').waitFor()
  await page.locator('#verse-16').waitFor({ state: 'visible' })
  const box = await page.locator('#verse-16').boundingBox()
  assert.isAbove(box!.y, 60)
  assert.isBelow(box!.y, 760)
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  assert.equal(
    await pane.getByLabel('Verse note', { exact: true }).inputValue(),
    'An unsaved thought'
  )
  await pane.getByRole('button', { name: 'Save annotation' }).click()
  await pane.locator('.notebook-entry .notebook-passage').click()
  await page.locator('#verse-16.bible-verse--highlighted').waitFor()
  assert.include(page.url(), 'verse=16')
  await page.locator('#verse-17 .verse-number').click()
  await pane.getByRole('button', { name: 'Ask a question', exact: true }).click()
  await pane.getByLabel('Your question').fill('A saved question')
  await pane.getByRole('button', { name: 'Save question' }).click()
  await pane.getByLabel('Add an answer').waitFor()
  await page.goto('/study-notes')
  await page.locator('.study-question-card .notebook-verse').click()
  await page.locator('#verse-17.bible-verse--highlighted').waitFor()
  await page.locator('#verse-18 .verse-number').click()
  await pane.getByRole('button', { name: 'New note' }).click()
  await pane.getByLabel('Notes', { exact: true }).fill('A saved note')
  await pane.getByText('Saved', { exact: true }).waitFor()
  await page.goto('/study-notes')
  await page.locator('.notebook-entry .notebook-verse').click()
  await page.locator('#verse-18.bible-verse--highlighted').waitFor()
}).timeout(30000)

test('touch holds select verses and a disjoint highlight leaves the gap untouched', async ({
  browser,
  assert,
  cleanup,
}) => {
  const page = await browser.newPage({
    baseURL: `http://${process.env.HOST}:${process.env.PORT}`,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  cleanup(() => page.close())
  page.setDefaultTimeout(5000)
  await page.goto('/bible?book=genesis&chapter=1')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  const session = await page.context().newCDPSession(page)
  const rect = (await page.locator('#verse-1 .verse-number').boundingBox())!
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }],
  })
  const actions = page.getByRole('group', { name: 'Selected scripture actions' })
  await actions.waitFor()
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.locator('#verse-3 .verse-number').tap()
  await actions.getByText(/2 selected/).waitFor()
  await page.screenshot({ path: 'tmp/mobile-verse-selection.png' })
  await actions.getByRole('button', { name: 'green highlight' }).tap()
  await actions.waitFor({ state: 'hidden' })
  assert.deepEqual(
    await page.evaluate<string[]>(
      "Array.from(document.querySelectorAll('[data-mark]'), n => n.id)"
    ),
    ['verse-1', 'verse-3']
  )
  await page.locator('#verse-2 .verse-number').tap()
  await page.getByLabel('Verse note', { exact: true }).waitFor()
}).timeout(20000)

test('a late word guide keeps the referenced verse on screen', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=1')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Hebrew guide' }).click()
  await page.locator('#verse-1 .word-guide').waitFor()
  await page.route('**/concordance/chapter?**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600))
    await route.continue()
  })
  await page.goto('/bible?book=genesis&chapter=2&translation=kjv&verse=17#verse-17')
  await page.locator('#verse-17 .word-guide').waitFor()
  await page.screenshot({ path: 'tmp/guide-late.png' })
  const top = (await page.locator('#verse-17 .verse-number').boundingBox())!.y
  assert.isAbove(top, 130)
  assert.isBelow(top, 770)
}).timeout(15000)
