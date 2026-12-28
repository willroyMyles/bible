import { test } from '@japa/runner'
import { scriptureSelection } from '../helpers/scripture_selection.js'
import { emptyStudy } from '../../shared/reader_study.js'

test('header reading settings opens a responsive modal with keyboard focus and persistent preferences', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  const trigger = page
    .locator('.header__right')
    .getByRole('button', { name: 'Reading settings', exact: true })
  const modal = page.getByRole('dialog', { name: 'Reading settings', exact: true })
  assert.equal(
    await page
      .locator('.study-reader-toolbar')
      .getByRole('button', { name: 'Reading settings', exact: true })
      .count(),
    0
  )
  await trigger.click()
  await modal.waitFor()
  await modal.getByLabel('Reading font', { exact: false }).selectOption('system')
  await modal.getByText('Settings save automatically in this browser.', { exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/reading-settings-modal-desktop.png', fullPage: false })
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  assert.isTrue(
    await page.evaluate<boolean>(
      "document.activeElement?.getAttribute('aria-label') === 'Reading settings'"
    )
  )
  await page.reload()
  await trigger.click()
  assert.equal(await modal.getByLabel('Reading font', { exact: false }).inputValue(), 'system')
  await page.setViewportSize({ width: 390, height: 844 })
  await modal
    .getByRole('button', { name: 'Reset reading settings', exact: true })
    .scrollIntoViewIfNeeded()
  await page.keyboard.press('Tab')
  assert.isTrue(
    await page.evaluate<boolean>(
      "document.querySelector('#reading-settings-dialog').contains(document.activeElement)"
    )
  )
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/reading-settings-modal-mobile.png', fullPage: false })
  await modal.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await modal.waitFor({ state: 'hidden' })
  await trigger.click()
  await modal.click({ position: { x: 1, y: 1 } })
  await modal.waitFor({ state: 'hidden' })
})

test('third pane switches tools, preserves annotation drafts, and collapses responsively', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 1440, height: 1000 })
  const pane = page.getByRole('complementary', { name: 'Study pane', exact: true })
  await page.getByRole('button', { name: 'Expand study pane' }).click()
  await pane.getByRole('tabpanel', { name: 'Analysis', exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).click()
  await pane.getByRole('tabpanel', { name: 'Sermon notes', exact: true }).waitFor()
  const readingWidth = () =>
    page.evaluate<number>("document.querySelector('.study-reading').getBoundingClientRect().width")
  const waitForPane = () =>
    page.waitForFunction(
      "document.querySelector('.study-reader-shell').getAnimations().length === 0"
    )
  await waitForPane()
  const expandedWidth = await readingWidth()
  await page.getByRole('button', { name: 'Collapse study pane' }).click()
  await waitForPane()
  assert.isAbove(await readingWidth(), expandedWidth + 200)
  assert.isFalse(await page.getByRole('button', { name: 'New sermon note' }).isVisible())
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  await pane.getByRole('tabpanel', { name: 'Notebook', exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Notebook', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await pane.getByRole('tabpanel', { name: 'Analysis', exact: true }).waitFor()
  assert.equal(await pane.getByRole('tab', { name: 'Annotations' }).count(), 0)
  await page.getByRole('button', { name: 'Annotate John 3:16', exact: true }).click()
  await pane.getByLabel('Verse note', { exact: true }).fill('A draft worth keeping.')
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).click()
  await page.getByRole('button', { name: 'Collapse study pane' }).click()
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  assert.equal(
    await pane.getByLabel('Verse note', { exact: true }).inputValue(),
    'A draft worth keeping.'
  )
  await page.getByRole('button', { name: 'Save annotation', exact: true }).click()
  await pane.getByText('A draft worth keeping.', { exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/study-third-pane-desktop.png', fullPage: true })
  await pane.getByText('A draft worth keeping.', { exact: true }).click()
  assert.equal(
    await pane.getByLabel('Verse note', { exact: true }).inputValue(),
    'A draft worth keeping.'
  )
  await pane.getByRole('button', { name: 'Close annotation' }).click()
  for (const width of [1100, 900, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await page
      .locator('.study-mobile-tabs')
      .getByRole('button', { name: 'Bible', exact: true })
      .click()
    await page.getByRole('button', { name: 'Annotate John 3:17', exact: true }).click()
    await pane.getByLabel('Verse note', { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Collapse study pane' }).click()
    assert.isTrue(await page.getByRole('heading', { name: 'John 3', exact: true }).isVisible())
    await page.getByRole('button', { name: 'Expand study pane' }).click()
    assert.isTrue(await page.getByRole('heading', { name: 'John 3', exact: true }).isVisible())
    assert.equal(await pane.getByRole('tabpanel').count(), 0)
    const bible = pane.getByRole('button', { name: 'Bible', exact: true })
    assert.equal(await bible.getAttribute('aria-pressed'), 'true')
    const initial = await bible.boundingBox()
    await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
    assert.equal(await bible.getAttribute('aria-pressed'), 'false')
    assert.equal((await bible.boundingBox())!.x, initial!.x)
    assert.equal(
      (await pane.getByRole('button', { name: 'Collapse study pane' }).boundingBox())!.y,
      initial!.y
    )
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
    )
  }
  await page.screenshot({ path: 'tmp/study-third-pane-mobile.png', fullPage: true })
})

test('section headings appear in KJV and drive passage navigation', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.getByRole('heading', { name: 'Jesus and Nicodemus', exact: true }).waitFor()
  await page.getByRole('heading', { name: 'John’s Testimony about Jesus', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Reading layout').selectOption('passage')
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('button', { name: 'Next passage', exact: true }).click()
  await page
    .getByRole('heading', { name: 'Jesus and Nicodemus', exact: true })
    .waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.study-verse').count(), 15)
  await page.getByRole('button', { name: 'Previous passage', exact: true }).click()
  await page.getByRole('heading', { name: 'Jesus and Nicodemus', exact: true }).waitFor()
  assert.equal(await page.locator('.study-verse').count(), 21)
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Reading layout').selectOption('fluid')
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  assert.equal(await page.locator('.study-section-heading').count(), 2)
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/reader-section-headings-mobile.png', fullPage: true })
})

test('annotation panel captures selected Scripture and preserves the draft when the range changes', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  await page
    .getByRole('tabpanel', { name: 'Notebook', exact: true })
    .getByRole('button', { name: 'Annotate passage', exact: true })
    .click()
  const editor = page.getByRole('region', { name: 'Verse annotation', exact: true })
  await editor.getByLabel('Verse note', { exact: true }).fill('Keep this reflection.')
  await editor.getByRole('button', { name: 'blue highlight', exact: true }).click()
  // Select backwards across verses, as with dragging or Shift+Arrow selection.
  await page.evaluate(scriptureSelection(18, 20, 16, 4))
  await editor.getByLabel('Selected passage').filter({ hasText: 'God so loved' }).waitFor()
  assert.equal(await editor.getByLabel('From verse', { exact: true }).inputValue(), '16')
  assert.equal(await editor.getByLabel('Through verse', { exact: true }).inputValue(), '18')
  assert.equal(
    await editor.getByLabel('Verse note', { exact: true }).inputValue(),
    'Keep this reflection.'
  )
  assert.equal(
    await editor
      .getByRole('button', { name: 'blue highlight', exact: true })
      .getAttribute('aria-pressed'),
    'true'
  )
  // A second selection replaces the passage, without resetting the note or color.
  await page.evaluate(scriptureSelection(17, 0, 17, 32))
  const expected = await page.evaluate<string>(
    "document.querySelector('#verse-17 .study-verse-text').textContent.slice(0, 32).trim()"
  )
  await page.getByText(expected, { exact: true }).waitFor()
  assert.equal(await editor.getByLabel('From verse', { exact: true }).inputValue(), '17')
  assert.equal(await editor.getByLabel('Through verse', { exact: true }).inputValue(), '17')
  await editor.getByRole('button', { name: 'Save annotation', exact: true }).click()
  await editor.waitFor({ state: 'hidden' })
  await page.reload()
  await page.getByRole('button', { name: 'Edit annotation on verse 17', exact: true }).click()
  assert.equal(await editor.getByLabel('Selected passage').textContent(), expected)
  assert.equal(
    await editor.getByLabel('Verse note', { exact: true }).inputValue(),
    'Keep this reflection.'
  )
  await page.screenshot({ path: 'tmp/annotation-selection-desktop.png', fullPage: false })
  await page
    .getByRole('tabpanel', { name: 'Notebook', exact: true })
    .getByRole('button', { name: 'Annotate passage', exact: true })
    .click()
  assert.equal(await editor.getByLabel('Verse note', { exact: true }).inputValue(), '')
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
})

test('reader saves range annotations with tags, restores them, and hides them on request', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.getByRole('button', { name: 'Annotate John 3:16', exact: true }).click()
  await page.getByLabel('Through verse', { exact: true }).selectOption('18')
  await page.getByRole('button', { name: 'blue highlight' }).click()
  await page.getByLabel('Verse note', { exact: true }).fill('Grace is a gift, not an achievement.')
  await page.getByLabel('New tag', { exact: true }).fill('Grace')
  await page.getByRole('button', { name: 'Add tag', exact: true }).click()
  await page.getByRole('button', { name: 'Save annotation', exact: true }).click()
  await page.getByRole('region', { name: 'Verse annotation' }).waitFor({ state: 'hidden' })
  await page.reload()
  await page.getByRole('button', { name: 'Edit annotation on verse 16' }).waitFor()
  assert.equal(
    await page.evaluate<string>(
      "getComputedStyle(document.querySelector('#verse-18 .verse-body')).backgroundColor"
    ),
    'rgba(169, 212, 161, 0.35)'
  )
  assert.equal(await page.locator('.study-verse-tag').count(), 1)
  await page.locator('#verse-18 .study-verse-tag').filter({ hasText: 'Grace' }).waitFor()
  await page.getByRole('button', { name: 'Edit annotation on verse 16' }).click()
  assert.equal(
    await page.getByLabel('Verse note', { exact: true }).inputValue(),
    'Grace is a gift, not an achievement.'
  )
  await page.getByRole('button', { name: 'Close annotation' }).click()
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Annotation display').selectOption('hidden')
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page
    .getByRole('button', { name: 'Edit annotation on verse 16' })
    .waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.study-verse-tag').count(), 0)
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Annotation display').selectOption('full')
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('button', { name: 'Edit annotation on verse 16' }).waitFor()
  await page.getByRole('link', { name: 'Notebook', exact: true }).click()
  await page.getByRole('tab', { name: 'Annotations', exact: true }).click()
  await page.getByLabel('Filter by tag').selectOption('Grace')
  await page.getByText('Grace is a gift, not an achievement.', { exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Backup', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export JSON backup', exact: true }).click()
  const savedDownload = await download
  assert.equal(savedDownload.suggestedFilename(), 'bible-study-backup.json')
})

test('reading preferences, passage progress, translations, local fonts and mobile layout work', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=1')
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Reading layout').selectOption('fluid')
  assert.isBelow(await page.locator('.bible-verses p').count(), 31)
  await page.getByRole('button', { name: 'Dyslexia-friendly preset' }).click()
  await page.locator('.study-verses[data-font="atkinson"]').waitFor()
  assert.isTrue(
    await page.evaluate<boolean>(
      `document.fonts.load('20px "Atkinson Hyperlegible"').then(() => document.fonts.check('20px "Atkinson Hyperlegible"'))`
    )
  )
  await page.getByLabel('Reading layout').selectOption('passage')
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('button', { name: 'Next passage', exact: true }).click()
  await page.getByRole('button', { name: 'Mark passage read', exact: true }).click()
  await page.getByRole('button', { name: 'Mark passage unread', exact: true }).waitFor()
  const passage = await page.locator('.study-passage-nav > span').textContent()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.reload()
  await page.getByRole('button', { name: 'Mark passage unread', exact: true }).waitFor()
  assert.equal(await page.locator('.study-passage-nav > span').textContent(), passage)
  await page.getByLabel('Translation', { exact: true }).selectOption('asv')
  await page.getByText('American Standard Version · Public Domain', { exact: false }).waitFor()
  assert.include(page.url(), 'translation=asv')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Reading guide').selectOption('ruler')
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.locator('.bible-verses').scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Move reading guide; use up and down arrows' }).focus()
  await page.keyboard.press('ArrowDown')
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/study-reader-mobile.png', fullPage: true })
})

test('sermon editor persists rich text and inserted verses and supports mobile switching', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=psalms&chapter=23')
  await page.setViewportSize({ width: 1600, height: 1050 })
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).click()
  await page.getByRole('button', { name: 'New sermon note', exact: true }).click()
  await page.getByLabel('Sermon title', { exact: true }).fill('The good shepherd')
  await page.getByLabel('Speaker', { exact: true }).fill('Sunday study')
  await page
    .getByRole('textbox', { name: 'Sermon notes', exact: true })
    .fill('He restores my soul.')
  await page.getByLabel('Insert through verse').selectOption('3')
  await page.getByRole('button', { name: 'Insert passage', exact: true }).click()
  await page.getByRole('button', { name: 'Save note now', exact: true }).click()
  await page
    .locator('.study-sermon-pane')
    .getByText('Saved in this browser', { exact: true })
    .waitFor()
  await page.screenshot({ path: 'tmp/study-reader-split.png', fullPage: true })
  await page.reload()
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).click()
  await page
    .getByRole('textbox', { name: 'Sermon notes', exact: true })
    .getByText('He restores my soul.', { exact: false })
    .waitFor()
  assert.include(
    await page.getByRole('textbox', { name: 'Sermon notes', exact: true }).textContent(),
    'The LORD is my shepherd'
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page
    .locator('.study-mobile-tabs')
    .getByRole('button', { name: 'Bible', exact: true })
    .click()
  assert.isFalse(await page.getByRole('textbox', { name: 'Sermon notes', exact: true }).isVisible())
  const swipeLeft = (selector: string) =>
    page.evaluate(`(() => {
    const target = document.querySelector('${selector}')
    const start = new Touch({ identifier: 1, target, clientX: 300, clientY: 200 })
    target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [start], changedTouches: [start] }))
    const end = new Touch({ identifier: 1, target, clientX: 50, clientY: 205 })
    target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [end] }))
  })()`)
  await swipeLeft('.study-tools-tabs svg')
  assert.isTrue(await page.locator('.study-reading').isVisible())
  await swipeLeft('.study-reader-shell')
  await page.getByRole('textbox', { name: 'Sermon notes', exact: true }).waitFor()
  assert.isTrue(await page.getByRole('textbox', { name: 'Sermon notes', exact: true }).isVisible())
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).click()
  assert.isTrue(await page.getByRole('textbox', { name: 'Sermon notes', exact: true }).isVisible())
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
})

test('continuous reading loads the next chapter without duplicate verse identities', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=2-john&chapter=1')
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Continue reading into the next chapter').check()
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Continue to 3 John 1', exact: true }).click()
  await page
    .locator('.study-continued')
    .getByRole('link', { name: '3 John 1', exact: true })
    .waitFor()
  assert.equal(await page.locator('.study-continued .study-verse').count(), 14)
  await page.getByRole('button', { name: 'Next chapter: Jude 1' }).waitFor()
  await page.getByRole('link', { name: 'Previous chapter: 2 John 1' }).waitFor()
  assert.isTrue(
    await page.evaluate<boolean>(
      "(() => { const ids = [...document.querySelectorAll('[id]')].map(n => n.id); return ids.length === new Set(ids).size })()"
    )
  )
})

test('backup import rejects corrupt files and safely merges rich notes without executing HTML', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/study-notes')
  await page.getByRole('tab', { name: 'Backup', exact: true }).click()
  await page.getByLabel('Choose JSON backup').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"schema":999}'),
  })
  await page.getByText('This is not a valid Bible study backup', { exact: false }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Merge backup', exact: true }).count(), 0)
  const backup = emptyStudy()
  backup.sermons = [
    {
      id: 'imported-sermon',
      title: 'Imported reflection',
      date: '2026-11-10',
      speaker: 'Study group',
      html: '<p><strong>Kept formatting</strong></p><img src=x onerror="window.studyXss=1"><script>window.studyXss=2</script><a href="javascript:window.studyXss=3">Unsafe link</a>',
      updatedAt: '2026-11-10T12:00:00Z',
    },
  ]
  await page.getByLabel('Choose JSON backup').setInputFiles({
    name: 'good.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: 'Merge backup', exact: true }).click()
  await page.getByText('Backup merged successfully.', { exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Sermons', exact: true }).click()
  await page.getByRole('button', { name: 'Imported reflection', exact: true }).click()
  await page.locator('.sermon-content strong').waitFor()
  assert.equal(
    await page
      .locator(
        '.sermon-content script, .sermon-content img, .sermon-content a[href^="javascript:"]'
      )
      .count(),
    0
  )
  assert.isTrue(await page.evaluate<boolean>('window.studyXss === undefined'))
  await page.reload()
  await page.getByRole('tab', { name: 'Sermons', exact: true }).click()
  assert.equal(
    await page.getByRole('button', { name: 'Imported reflection', exact: true }).count(),
    1
  )
})

test('unavailable local storage reports the failure without blocking Bible reading', async ({
  browserContext,
  assert,
}) => {
  await browserContext.addInitScript(
    "Object.defineProperty(window, 'indexedDB', { get() { throw new Error('Storage blocked for test') } })"
  )
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.getByRole('alert').filter({ hasText: 'Local study storage is unavailable' }).waitFor()
  assert.equal(await page.locator('.study-verse').count(), 36)
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  assert.isTrue(
    await page.getByRole('button', { name: 'Annotate passage', exact: true }).isDisabled()
  )
  await page.getByRole('button', { name: 'Next chapter: John 4', exact: true }).click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
})

test('independent tabs retain each other’s notes and settings', async ({
  browserContext,
  assert,
}) => {
  const first = await browserContext.visit('/bible?book=john&chapter=3')
  const second = await browserContext.visit('/bible?book=psalms&chapter=23')
  await first.getByRole('button', { name: 'Annotate John 3:16', exact: true }).click()
  await first.getByLabel('Verse note', { exact: true }).fill('First tab note')
  await second.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await Promise.all([
    first.getByRole('button', { name: 'Save annotation', exact: true }).click(),
    second.getByLabel('Reading font', { exact: false }).selectOption('system'),
  ])
  await first.getByRole('region', { name: 'Verse annotation' }).waitFor({ state: 'hidden' })
  await second.locator('.study-verses[data-font="system"]').waitFor()
  await first.reload()
  await first.locator('.study-verses[data-font="system"]').waitFor()
  await first.getByRole('button', { name: 'Edit annotation on verse 16' }).click()
  assert.equal(await first.getByLabel('Verse note', { exact: true }).inputValue(), 'First tab note')
})
