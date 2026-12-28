import { test } from '@japa/runner'

test('global notebook saves, organizes and finds notes across tabs and reloads', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/reference')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('button', { name: 'Global notebook', exact: true }).click()
  const drawer = page.getByRole('complementary', { name: 'Global notebook' })
  await drawer.getByRole('button', { name: 'New note' }).click()
  await drawer.getByLabel('Note title', { exact: true }).fill('Connected faith study')
  await drawer
    .getByLabel('Notes', { exact: true })
    .fill('Follow this thought across the whole library.')
  await drawer.getByLabel('Tags', { exact: false }).fill('Faith, Sunday')
  await drawer.getByRole('button', { name: 'blue note', exact: true }).click()
  await drawer.getByText('Saved', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Collapse navigation', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Bible', exact: true })
    .click()
  assert.equal(
    await drawer.getByLabel('Note title', { exact: true }).inputValue(),
    'Connected faith study'
  )
  await drawer.getByRole('button', { name: 'Done', exact: true }).click()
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
  await page.getByRole('button', { name: 'Global search', exact: true }).click()
  await search.fill('Connected faith study')
  await page.getByRole('option', { name: /Connected faith study/ }).click()
  await drawer.getByLabel('Note title', { exact: true }).waitFor()
  assert.equal(
    await drawer.getByLabel('Note title', { exact: true }).inputValue(),
    'Connected faith study'
  )
}).timeout(60000)

test('master search navigates verse ranges and has loading, empty and keyboard states', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/dashboard')
  const search = page.getByRole('combobox', { name: 'Search all tabs or jump to a verse' })
  const trigger = page.getByRole('button', { name: 'Global search', exact: true })
  assert.isFalse(await search.isVisible())
  assert.equal(await page.locator('.header--bar .bible-brand').count(), 0)
  await trigger.click()
  assert.isTrue(await page.locator('.global-search input:focus').isVisible())
  await page.keyboard.type('John 3:16–18')
  await page
    .getByRole('group', { name: 'Jump to passage', exact: true })
    .getByRole('option')
    .waitFor()
  const passage = page.getByRole('option', { name: /John 3:16/ })
  assert.equal(await passage.count(), 1)
  assert.include(await passage.innerText(), 'Cross-references')
  await search.press('Enter')
  await page.waitForURL(/book=john&chapter=3&translation=kjv&verse=16&endVerse=18/)
  await page.locator('#verse-16').waitFor()
  await trigger.waitFor()
  await page.keyboard.press('Control+k')
  assert.isTrue(await page.locator('.global-search input:focus').isVisible())
  await search.fill('zzzzzzzznonexistent')
  await page.getByText(/No results for/).waitFor()
  await search.press('Escape')
  assert.isTrue(await page.locator('.global-search__trigger:focus').isVisible())
  await search.waitFor({ state: 'hidden' })
  await trigger.click()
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
    const drawer = page.getByRole('complementary', { name: 'Global notebook' })
    await page.waitForFunction(
      "document.querySelector('#global-notebook').getBoundingClientRect().right <= innerWidth"
    )
    const box = (await drawer.boundingBox())!
    assert.isAtLeast(box.x, 0)
    assert.isAtMost(box.x + box.width, width)
  }
  await page.screenshot({ path: 'tmp/global-notebook-mobile.png' })
  await page.getByRole('button', { name: 'Close global notebook' }).click()
  await page.getByRole('button', { name: 'Expand navigation', exact: true }).click()
  assert.isTrue(await page.getByRole('navigation', { name: 'Main navigation' }).isVisible())
  await page.getByRole('button', { name: 'Collapse navigation', exact: true }).click()
  await page.getByRole('navigation', { name: 'Main navigation' }).waitFor({ state: 'hidden' })
  const search = page.getByRole('combobox', { name: 'Search all tabs or jump to a verse' })
  const trigger = page.getByRole('button', { name: 'Global search', exact: true })
  const header = page.locator('.header--bar')
  const height = (await header.boundingBox())!.height
  await trigger.click()
  assert.isTrue(await page.locator('.global-search input:focus').isVisible())
  assert.equal((await header.boundingBox())!.height, height)
  await search.fill('faith')
  await page.getByRole('group', { name: 'Topics', exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/global-search-mobile.png' })
  await page.getByRole('button', { name: 'Clear global search' }).click()
  assert.equal(await search.inputValue(), '')
  await page.getByRole('button', { name: 'Close global search' }).click()
  await trigger.click()
  await page.locator('.app-main').click({ position: { x: 5, y: 400 } })
  await trigger.waitFor()
}).timeout(60000)

test('notes and questions share one notebook, search and legacy links', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/study-notes')
  await page.setViewportSize({ width: 390, height: 844 })
  const library = page.getByRole('tabpanel', { name: 'All notes', exact: true })
  await library.getByRole('button', { name: 'New note' }).click()
  await library.getByRole('button', { name: 'Done' }).click()
  assert.equal(await library.locator('.notebook-entry').count(), 0)
  await library.getByRole('button', { name: 'New note' }).click()
  await library.getByLabel('Notes', { exact: true }).fill('A thought about mercy')
  await library.getByText('Saved', { exact: true }).waitFor()
  const note = new URL(page.url()).searchParams.get('note')
  await library.getByRole('button', { name: 'Done' }).click()
  await library.getByRole('button', { name: 'Ask a question' }).click()
  await library.getByLabel('Your question').fill('How can we show mercy?')
  await library.getByRole('button', { name: 'Save question' }).click()
  await library.getByLabel('Add an answer').fill('By showing kindness.')
  await library.getByRole('button', { name: 'Save answer' }).click()
  await library.getByText('1 answer', { exact: true }).waitFor()
  const question = new URL(page.url()).searchParams.get('question')
  await library.getByLabel('Search notebook').fill('mercy')
  await library.getByRole('button', { name: /A thought about mercy/ }).waitFor()
  await library.getByRole('button', { name: /How can we show mercy/ }).waitFor()
  await page.screenshot({ path: 'tmp/notebook-mixed-mobile.png' })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.goto('/study-notes?tab=pages&note=' + note)
  assert.equal(
    await library.getByLabel('Notes', { exact: true }).inputValue(),
    'A thought about mercy'
  )
  await page.goto('/study-notes?tab=qa&note=' + question)
  await library.getByText('By showing kindness.', { exact: true }).waitFor()
  await page.goto('/dashboard')
  await page.getByRole('button', { name: 'Global notebook', exact: true }).click()
  const drawer = page.getByRole('complementary', { name: 'Global notebook' })
  await drawer.getByLabel('Search notebook').fill('kindness')
  await drawer.getByRole('button', { name: /How can we show mercy/ }).click()
  await drawer.getByLabel('Add an answer').fill('By forgiving others.')
  await drawer.getByRole('button', { name: 'Save answer' }).click()
  await drawer.getByText('2 answers', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Close global notebook' }).click()
  await page.getByRole('button', { name: 'Global search', exact: true }).click()
  await page.getByLabel(/My notes only/).check()
  await page.getByRole('combobox', { name: 'Search all tabs or jump to a verse' }).fill('forgiving')
  await page.getByRole('option', { name: /How can we show mercy/ }).click()
  await drawer.getByText('By forgiving others.', { exact: true }).waitFor()
})

test('a horizontal edge swipe opens navigation without scrolling the reader underneath', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 390, height: 520 })
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.evaluate("document.querySelector('#verse-16').scrollIntoView({block:'center'})")
  const start = await page.evaluate<number>('window.scrollY')
  const swipe = (x: number, y: number) =>
    page.evaluate(`(()=>{
    const target = document.querySelector('.study-reader-shell')
    const touch = (clientX, clientY) => new Touch({ identifier: 1, target, clientX, clientY })
    target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch(10,200)] }))
    target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [touch(${x},${y})] }))
  })()`)
  const menu = page.getByRole('navigation', { name: 'Main navigation' })
  await swipe(35, 340)
  assert.isFalse(await menu.isVisible())
  await swipe(180, 208)
  await menu.waitFor({ timeout: 3000 })
  await page.waitForFunction(
    "document.querySelector('#main-navigation').getBoundingClientRect().x === 0"
  )
  await page.mouse.move(150, 310)
  await page.mouse.wheel(0, 1200)
  await page.waitForFunction(
    "document.querySelector('#main-navigation').scrollTop > 0",
    undefined,
    { timeout: 3000 }
  )
  await page.mouse.move(360, 310)
  await page.mouse.wheel(0, 600)
  await page.getByRole('button', { name: 'Dismiss menu' }).click({ position: { x: 360, y: 310 } })
  await menu.waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate<number>('window.scrollY'), start)
}).timeout(30000)
