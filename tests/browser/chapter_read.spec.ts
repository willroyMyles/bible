import { test } from '@japa/runner'
import { scriptureSelection } from '../helpers/scripture_selection.js'

test('marking a chapter read persists and shades its chapter selector', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  const navigation = page.getByRole('navigation', { name: 'Chapter navigation', exact: true })
  const chapter = page.getByRole('link', { name: 'John 3', exact: true })
  const markRead = navigation.getByRole('button', { name: 'Mark as read', exact: true })
  await markRead.waitFor()
  assert.isNull(await chapter.getAttribute('data-read'))
  const background = `getComputedStyle(document.querySelector('.bible-chapters a[aria-label="John 3"]')).backgroundColor`
  const unread = await page.evaluate<string>(background)
  assert.notEqual(unread, 'rgba(0, 0, 0, 0)')
  await markRead.click()
  await navigation.getByRole('button', { name: 'Read', exact: true }).waitFor()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  assert.equal(await chapter.getAttribute('data-read'), 'true')
  assert.notEqual(await page.evaluate<string>(background), unread)
  await page.reload()
  await navigation.getByRole('button', { name: 'Read', exact: true }).waitFor()
  assert.equal(await chapter.getAttribute('data-read'), 'true')
  await navigation.getByRole('button', { name: 'Next chapter: John 4', exact: true }).click()
  await navigation.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  await markRead.waitFor()
  assert.equal(await chapter.getAttribute('data-read'), 'true')
  assert.isNull(
    await page.getByRole('link', { name: 'John 4', exact: true }).getAttribute('data-read')
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await markRead.scrollIntoViewIfNeeded()
  const previous = await navigation
    .getByRole('link', { name: 'Previous chapter: John 3' })
    .boundingBox()
  const mark = await markRead.boundingBox()
  const next = await navigation.getByRole('button', { name: 'Next chapter: John 5' }).boundingBox()
  assert.isAtMost(previous!.x + previous!.width, mark!.x)
  assert.isAtMost(mark!.x + mark!.width, next!.x)
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/chapter-read-mobile.png' })
})

test('chapter progress fills by verse and the context menu preserves the reading position', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=asv')
  const saved = page.getByText('Study saved in this browser', { exact: true })
  await saved.waitFor()
  const current = page.getByRole('link', { name: 'John 3', exact: true })
  const other = page.getByRole('link', { name: 'John 4', exact: true })
  const mark = page.getByRole('button', { name: 'Mark chapter as read', exact: true })
  const clear = page.getByRole('button', { name: 'Mark chapter as unread', exact: true })
  assert.equal(await page.locator('.reader-location').count(), 0)
  await page.locator('#verse-1').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(1, 0, 9, 5))
  await page.getByRole('button', { name: 'Mark selected scripture as read' }).click()
  await saved.waitFor()
  assert.equal(await current.getAttribute('aria-description'), '9 of 36 verses read')
  assert.match(
    await page.evaluate<string>(
      `getComputedStyle(document.querySelector('.bible-chapters a[aria-current]')).backgroundImage`
    ),
    /linear-gradient\(.*25%, .*25%\)/
  )
  await other.click({ button: 'right' })
  await mark.click()
  await saved.waitFor()
  assert.equal(await other.getAttribute('data-read'), 'true')
  assert.equal(await current.getAttribute('aria-current'), 'page')
  await page.locator('.bible-books').screenshot({ path: 'tmp/chapter-progress.png' })
  await page.goto('/bible')
  await page.waitForURL(/book=john&chapter=3&translation=asv/)
  await saved.waitFor()
  assert.equal(await other.getAttribute('data-read'), 'true')
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await current.click({ button: 'right' })
  await clear.waitFor()
  await mark.waitFor()
  await page.screenshot({ path: 'tmp/chapter-menu-dark.png' })
  await page.keyboard.press('Escape')
  await mark.waitFor({ state: 'hidden' })
  await page.locator('#chapter-title').click({ button: 'right' })
  await clear.click()
  await saved.waitFor()
  await page.reload()
  await saved.waitFor()
  assert.equal(await current.getAttribute('aria-description'), 'Unread')
  assert.equal(await other.getAttribute('data-read'), 'true')
  await page.getByLabel('Translation', { exact: true }).selectOption('kjv')
  await page.waitForURL(/translation=kjv/)
  assert.equal(await other.getAttribute('aria-description'), 'Unread')
})

test('a single verse stays visible in the chapter grid across themes and reloads', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=exodus&chapter=6&translation=kjv')
  const saved = page.getByText('Study saved in this browser', { exact: true })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chapter = (n: number) => page.getByRole('link', { name: `Exodus ${n}`, exact: true })
  await saved.waitFor()
  await button('Log reading').click()
  const dialog = page.getByRole('dialog', { name: 'Log reading' })
  await button('Verse 1').click()
  await button('Chapters').click()
  await button('Chapter 5').click()
  await dialog.getByRole('button', { name: 'Mark as read' }).click()
  await dialog.waitFor({ state: 'hidden' })

  const checkGrid = async () => {
    await saved.waitFor()
    assert.equal(await chapter(5).getAttribute('data-read'), 'true')
    assert.equal(await chapter(6).getAttribute('aria-description'), '1 of 30 verses read')
    assert.equal(await chapter(7).getAttribute('aria-description'), 'Unread')
    const fill = await page.evaluate<string>(
      "getComputedStyle(document.querySelector('.bible-chapters a[aria-current]')).backgroundImage"
    )
    assert.match(fill, /4px, .*4px\).*3\.33\d*%/)
  }
  await checkGrid()
  await button('Reading settings').click()
  await page.getByRole('radio', { name: 'Tokyo Night' }).check()
  await page.keyboard.press('Escape')
  await checkGrid()
  await button('Switch to dark theme').click()
  await checkGrid()
  await page.reload()
  await checkGrid()
})

test('whole chapter marks respect omitted verses', async ({ browserContext, assert }) => {
  const page = await browserContext.visit('/bible?book=acts&chapter=8&translation=rv')
  const saved = page.getByText('Study saved in this browser', { exact: true })
  await saved.waitFor()
  const chapter = page.getByRole('link', { name: 'Acts 8', exact: true })
  const navigation = page.getByRole('navigation', { name: 'Chapter navigation' })
  await chapter.click({ button: 'right' })
  await page.getByRole('button', { name: 'Mark chapter as read' }).click()
  await navigation.getByRole('button', { name: 'Read', exact: true }).waitFor()
  await saved.waitFor()
  assert.equal(await chapter.getAttribute('data-read'), 'true')
  await chapter.click({ button: 'right' })
  await page.getByRole('button', { name: 'Mark chapter as unread' }).click()
  await navigation.getByRole('button', { name: 'Mark as read', exact: true }).waitFor()
  assert.equal(await chapter.getAttribute('aria-description'), 'Unread')
})

test('chapter menu stays open through scrolling and closes on an outside click', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=9&translation=asv')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  const chapter = page.getByRole('link', { name: 'Genesis 9', exact: true })
  const menu = page.getByRole('group', { name: 'Genesis 9 reading progress' })
  await chapter.click({ button: 'right' })
  await menu.waitFor()
  await page.evaluate(`new Promise(resolve => {
    const list = document.querySelector('#bible-books-list')
    list.addEventListener('scroll', () => requestAnimationFrame(() => resolve(true)), { once: true })
    list.scrollBy(0, 8)
  })`)
  assert.isTrue(await menu.isVisible())
  await menu.getByRole('button', { name: 'Mark chapter as read' }).click()
  await menu.waitFor({ state: 'hidden' })
  assert.equal(await chapter.getAttribute('data-read'), 'true')
  await chapter.click({ button: 'right' })
  await menu.waitFor()
  await page.locator('#chapter-title').click()
  await menu.waitFor({ state: 'hidden' })
  assert.equal(await chapter.getAttribute('data-read'), 'true')
})

test('completion toast tracks chapters read per book and translation across navigation', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=9&translation=asv')
  const saved = page.getByText('Study saved in this browser', { exact: true })
  const toast = page.locator('.chapter-toast')
  const ring = toast.getByRole('progressbar', { name: 'Chapters read in Genesis' })
  await saved.waitFor()
  assert.equal(await toast.count(), 0)
  await page.getByRole('link', { name: 'Genesis 3', exact: true }).click({ button: 'right' })
  await page.getByRole('button', { name: 'Mark chapter as read' }).click()
  await toast.getByText('Genesis 3 marked as read').waitFor()
  await toast.getByText('1/50 chapters read').waitFor()
  assert.equal(await ring.getAttribute('aria-valuenow'), '1')
  assert.equal(await ring.getAttribute('aria-valuemax'), '50')
  assert.equal(await toast.getAttribute('data-x-position'), 'right')
  assert.equal(await toast.getAttribute('data-y-position'), 'bottom')
  const navigation = page.getByRole('navigation', { name: 'Chapter navigation' })
  await navigation.getByRole('button', { name: 'Mark as read' }).click()
  await toast.getByText('2/50 chapters read').waitFor()
  assert.equal(await ring.getAttribute('aria-valuenow'), '2')
  assert.equal(await toast.count(), 1)
  await page.reload()
  await saved.waitFor()
  assert.equal(await toast.count(), 0)
  await page.getByLabel('Translation', { exact: true }).selectOption('kjv')
  await page.waitForURL(/translation=kjv/)
  await saved.waitFor()
  await navigation.getByRole('button', { name: 'Mark as read' }).click()
  await navigation.getByRole('button', { name: 'Next chapter: Genesis 10' }).click()
  await navigation.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'Genesis 10', exact: true }).waitFor()
  await toast.getByText('Genesis 9 marked as read').waitFor()
  await toast.getByText('1/50 chapters read').waitFor()
  await page.screenshot({ path: 'tmp/chapter-toast.png', animations: 'disabled' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: 'tmp/chapter-toast-mobile.png', animations: 'disabled' })
  const box = await toast.boundingBox()
  assert.isAtLeast(box!.y + box!.height, 820)
  assert.isAtMost(box!.y + box!.height, 844)
  assert.isAtLeast(box!.x + box!.width, 366)
  assert.isAtMost(box!.x + box!.width, 390)
  assert.isAtLeast(box!.x, 0)
})

test('automatic verse marks require reading time and a forward crossing', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  await page.clock.install()
  await page.goto('/bible?book=john&chapter=3&translation=asv')
  const grid = page.locator('.bible-chapters a[aria-label="John 3"]')
  const saved = page.getByText('Study saved in this browser', { exact: true })
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  const checkbox = page.getByLabel('Mark verses read as they pass the reading line')
  assert.isFalse(await checkbox.isChecked())
  await checkbox.check()
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await saved.waitFor()
  await page.reload()
  await saved.waitFor()
  // Finish restoring the saved reading position before simulating a forward crossing.
  await page.clock.fastForward(150)
  const move = (verse: number, distance: number) =>
    page.evaluate(`new Promise(resolve => {
      const reader = document.querySelector('.study-reading')
      const line = document.querySelector('.study-reader-header').getBoundingClientRect().bottom + 20
      const bottom = document.querySelector('#verse-${verse}').getBoundingClientRect().bottom
      reader.scrollBy(0, bottom - line + ${distance})
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))
    })`)
  await move(8, 10)
  await saved.waitFor()
  assert.equal(await grid.getAttribute('aria-description'), 'Unread')
  await move(9, -20)
  await page.clock.fastForward(15000)
  assert.equal(await grid.getAttribute('aria-description'), 'Unread')
  await move(9, 10)
  await saved.waitFor()
  assert.equal(await grid.getAttribute('aria-description'), '1 of 36 verses read')
  await move(6, -20)
  await move(35, 10)
  await saved.waitFor()
  assert.equal(await grid.getAttribute('aria-description'), '1 of 36 verses read')
  await page.getByRole('button', { name: 'Next chapter: John 4' }).click()
  await page.getByRole('button', { name: 'Mark as read and next chapter' }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  assert.equal(await grid.getAttribute('aria-description'), 'Read')
})

test('continuous reading skips fast jumps and marks chapters read at a reading pace', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  await page.clock.install()
  await page.goto('/bible?book=psalms&chapter=133&translation=asv')
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  assert.isFalse(await page.getByLabel('Mark chapters read when I reach the end').isChecked())
  await page.getByLabel('Continue reading into the next chapter').check()
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const chapter = (n: number) => page.locator(`.bible-chapters a[aria-label="Psalms ${n}"]`)
  const moveHeading = (index: number, offset: number) =>
    page.evaluate(`new Promise(resolve => {
      const reader = document.querySelector('.study-reading')
      const line = document.querySelector('.study-reader-header').getBoundingClientRect().bottom + 20
      const heading = document.querySelectorAll('.study-continued > h2')[${index}]
      reader.scrollBy(0, heading.getBoundingClientRect().top - line - ${offset})
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))
    })`)
  for (const n of [133, 134]) {
    await page.locator('.study-load-next').scrollIntoViewIfNeeded()
    await page
      .locator('.study-continued > h2')
      .nth(n - 133)
      .waitFor()
    await moveHeading(n - 133, -8)
    assert.isNull(await chapter(n).getAttribute('data-read'))
    await page.evaluate(`new Promise(resolve => {
      const reader = document.querySelector('.study-reading')
      reader.addEventListener('scroll', () => resolve(true), {once:true})
      document.querySelector('[data-reading-chapter="${n}"][data-reading-verse="1"]').scrollIntoView({block:'start'})
    })`)
    await page.clock.fastForward(20000)
    await moveHeading(n - 133, 8)
    assert.isNull(await chapter(n).getAttribute('data-read'))
    await moveHeading(n - 133, -8)
    await page.getByText(`Psalms ${n} marked as read`, { exact: true }).waitFor({ timeout: 3000 })
    assert.equal(await chapter(n).getAttribute('data-read'), 'true')
    assert.isNull(await chapter(n + 1).getAttribute('data-read'))
  }
  await moveHeading(0, 40)
  assert.isNull(await chapter(135).getAttribute('data-read'))
  await page.reload()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  assert.equal(await chapter(133).getAttribute('data-read'), 'true')
  assert.equal(await chapter(134).getAttribute('data-read'), 'true')
  assert.isNull(await chapter(135).getAttribute('data-read'))
})

test('continuous reading uses the mobile ruler across books', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  await page.clock.install()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/bible?book=2-john&chapter=1')
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Reading guide').selectOption('ruler')
  await page.getByLabel('Mark chapters read when I reach the end').check()
  await page.getByLabel('Continue reading into the next chapter').check()
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.locator('.study-load-next').scrollIntoViewIfNeeded()
  await page.locator('.study-continued > h2').waitFor()
  await page.evaluate(`new Promise(resolve => {
    window.addEventListener('scroll', () => resolve(true), {once:true})
    window.scrollTo(0,0)
  })`)
  for (let i = 0; i < 40; i++) {
    const distance = await page.evaluate<number>(
      "document.querySelector('.study-continued > h2').getBoundingClientRect().top - 420"
    )
    if (distance <= 1) break
    await page.clock.fastForward(20000)
    await page.evaluate(`new Promise(resolve => {
      window.addEventListener('scroll', () => resolve(true), {once:true})
      window.scrollBy(0, ${Math.min(250, distance)})
    })`)
  }
  await page.clock.fastForward(20000)
  await page.locator('.study-reading-guide').waitFor()
  assert.equal(await page.locator('.chapter-toast').count(), 0)
  await page.evaluate(`window.scrollBy(0, document.querySelector('.study-continued > h2').getBoundingClientRect().top
    - document.querySelector('.study-reading-guide').getBoundingClientRect().bottom + 5)`)
  await page.getByText('2 John 1 marked as read', { exact: true }).waitFor({ timeout: 3000 })
})

test('explicit completion advances and the end marker ignores jumps', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  await page.clock.install()
  await page.setViewportSize({ width: 1440, height: 1050 })
  await page.goto('/bible?book=psalms&chapter=117')
  const saved = page.getByText('Study saved in this browser', { exact: true })
  const chapter = (n: number) => page.locator(`.bible-chapters a[aria-label="Psalms ${n}"]`)
  await saved.waitFor()
  await page.clock.fastForward(15000)
  assert.isNull(await chapter(117).getAttribute('data-read'))
  await page.getByRole('button', { name: 'Next chapter: Psalms 118' }).click()
  await page.getByRole('button', { name: 'Mark as read and next chapter' }).click()
  await page.getByRole('heading', { name: 'Psalms 118', exact: true }).waitFor()
  assert.equal(await chapter(117).getAttribute('data-read'), 'true')
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Mark chapters read when I reach the end').check()
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.locator('.study-end-marker').scrollIntoViewIfNeeded()
  await page.clock.fastForward(60000)
  await saved.waitFor()
  assert.equal(await chapter(118).getAttribute('aria-description'), 'Unread')
  await page.getByRole('button', { name: 'Next chapter: Psalms 119' }).click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'Psalms 119', exact: true }).waitFor()
  assert.isNull(await chapter(118).getAttribute('data-read'))
  await chapter(134).click()
  await page.getByRole('heading', { name: 'Psalms 134', exact: true }).waitFor()
  await saved.waitFor()
  assert.isNull(await chapter(134).getAttribute('data-read'))
  await page.clock.fastForward(15000)
  await page.getByText('Psalms 134 marked as read', { exact: true }).waitFor({ timeout: 3000 })
})

test('flowing verses use the selected pace and ignore a quick pass', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  await page.clock.install()
  await page.goto('/bible?book=john&chapter=1&translation=kjv')
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Reading layout').selectOption('fluid')
  await page.getByLabel('Reading pace').selectOption('100')
  await page.getByLabel('Mark verses read as they pass the reading line').check()
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const grid = page.locator('.bible-chapters a[aria-label="John 1"]')
  const move = (offset: number) =>
    page.evaluate(`new Promise(resolve => {
    const reader = document.querySelector('.study-reading')
    const line = document.querySelector('.study-reader-header').getBoundingClientRect().bottom + 20
    reader.addEventListener('scroll', () => resolve(true), {once:true})
    reader.scrollBy(0, document.querySelector('#verse-1').getBoundingClientRect().bottom - line + ${offset})
  })`)
  await move(-15)
  await page.clock.fastForward(3000)
  await move(5)
  assert.equal(await grid.getAttribute('aria-description'), 'Unread')
  await move(-15)
  await page.clock.fastForward(4000)
  await move(5)
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  assert.equal(await grid.getAttribute('aria-description'), '1 of 51 verses read')
})
