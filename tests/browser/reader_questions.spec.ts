import { test } from '@japa/runner'
import { scriptureSelection } from '../helpers/scripture_selection.js'
import { emptyStudy } from '../../shared/reader_study.js'

test('Q&A selection saves a question, multiple answers, verse markers and restores legacy storage', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByText('Study saved in this browser', { exact: true }).first().waitFor()
  const { questions: omittedQuestions, ...legacy } = emptyStudy()
  // Exercise the first write to an existing notebook, not only a fresh database.
  await page.evaluate(`new Promise((resolve, reject) => {
    const request = indexedDB.open('bible-study', 1);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('workspace', 'readwrite');
      tx.objectStore('workspace').put(${JSON.stringify(legacy)}, 'data');
      tx.oncomplete = () => { db.close(); resolve(true) };
      tx.onerror = () => reject(tx.error);
    };
  })`)
  await page.reload()
  await page.getByText('Study saved in this browser', { exact: true }).first().waitFor()
  await page.getByRole('button', { name: 'Expand study pane' }).waitFor()
  await page.locator('#verse-16').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(17, 35, 16, 4))
  const actions = page.getByRole('group', { name: 'Selected scripture actions' })
  await actions.waitFor()
  await actions.getByRole('button', { name: 'Add to queue' }).waitFor()
  await actions.getByRole('button', { name: 'Save selected scripture for later' }).waitFor()
  await page.screenshot({ path: 'tmp/qa-selection-popup.png', fullPage: false })
  await actions.getByRole('button', { name: 'Ask a question about selected scripture' }).click()
  const pane = page.getByRole('tabpanel', { name: 'Notebook', exact: true })
  await pane.waitFor()
  assert.isTrue(
    await page.evaluate<boolean>(
      'document.activeElement === document.querySelector(\'[aria-label="New question"] textarea\')'
    )
  )
  const quote = await pane.getByLabel('Question passage').textContent()
  assert.include(quote!, 'God so loved the world')
  assert.notInclude(quote!, '17')
  assert.isTrue(await pane.getByRole('button', { name: 'Save question', exact: true }).isDisabled())
  await pane
    .getByLabel('Your question', { exact: true })
    .fill('What does this passage teach about love?')
  await pane.getByRole('button', { name: 'Annotate passage' }).click()
  assert.equal(await pane.getByLabel('Selected passage').textContent(), quote)
  await pane.getByRole('button', { name: 'Ask a question', exact: true }).click()
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).click()
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  assert.equal(
    await pane.getByLabel('Your question', { exact: true }).inputValue(),
    'What does this passage teach about love?'
  )
  await pane.getByRole('button', { name: 'Save question', exact: true }).click()
  await pane.getByLabel('Add an answer', { exact: true }).fill('Love is shown by giving.')
  await pane.getByRole('button', { name: 'Save answer', exact: true }).click()
  await pane
    .getByRole('list', { name: 'Answers' })
    .getByText('Love is shown by giving.', { exact: true })
    .waitFor()
  await pane
    .getByLabel('Add an answer', { exact: true })
    .fill('The invitation is for the whole world.')
  await pane.getByRole('button', { name: 'Save answer', exact: true }).click()
  await pane.getByText('2 answers', { exact: true }).waitFor()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.reload()
  await page.getByRole('button', { name: 'View 1 question on John 3:17', exact: true }).click()
  await pane.getByText('Love is shown by giving.', { exact: true }).waitFor()
  await pane.getByText('The invitation is for the whole world.', { exact: true }).waitFor()
  assert.equal(await pane.locator('blockquote').textContent(), quote)
  await page.screenshot({ path: 'tmp/qa-desktop.png', fullPage: false })
  await page.goto('/bible?book=genesis&chapter=1')
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  await pane.getByText('No notes or questions here yet.', { exact: true }).waitFor()
  assert.equal(await pane.locator('.study-question-card').count(), 0)
  await page.goto('/bible?book=john&chapter=4')
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  await pane.getByText('No notes or questions here yet.', { exact: true }).waitFor()
  await page.goto('/study-notes')
  const library = page.getByRole('tabpanel', { name: 'All notes', exact: true })
  assert.equal(await page.getByRole('tab', { name: /^(Pages|Q&A|Questions)$/ }).count(), 0)
  await library.getByLabel('Search notebook').fill('whole world')
  await library.getByText('What does this passage teach about love?', { exact: true }).waitFor()
  await library.getByLabel('Search notebook').fill('no matching question')
  await library.getByText('No matching notes or questions.', { exact: true }).waitFor()
  await library.getByLabel('Search notebook').fill('')
  await library.getByRole('button', { name: /What does this passage/ }).click()
  await library
    .getByLabel('Add an answer', { exact: true })
    .fill('An answer from the study library.')
  await library.getByRole('button', { name: 'Save answer', exact: true }).click()
  await library.getByText('3 answers', { exact: true }).waitFor()
  await page
    .getByText('Saved in this browser · Export a backup to keep a copy.', { exact: true })
    .waitFor()
  await page.reload()
  await library.getByText('An answer from the study library.', { exact: true }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await library.getByLabel('Add an answer', { exact: true }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'tmp/qa-mobile.png', fullPage: false })
})

test('selection popup opens annotations and Strong’s and supports Q&A in other translations', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.getByText('Study saved in this browser', { exact: true }).first().waitFor()
  await page.locator('#verse-16').scrollIntoViewIfNeeded()
  const select = scriptureSelection(16, 4, 16, 20)
  await page.evaluate(select)
  await page.getByRole('button', { name: 'Strong’s for selected scripture' }).click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('region', { name: 'G2316 dictionary entry', exact: true }).waitFor()
  await modal.getByRole('button', { name: 'Close word study' }).click()
  await modal.waitFor({ state: 'hidden' })
  await page.evaluate(`(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('#verse-16 .study-verse-text'));
    window.getSelection().removeAllRanges(); window.getSelection().addRange(range);
  })()`)
  await page.getByRole('button', { name: 'Strong’s for selected scripture' }).click()
  await modal.getByRole('region', { name: 'G2316 dictionary entry', exact: true }).waitFor()
  assert.isAbove(await modal.locator('.strong-entry').count(), 12)
  await modal.getByRole('button', { name: 'Close word study' }).click()
  await modal.waitFor({ state: 'hidden' })
  await page.evaluate(select)
  await page.getByRole('button', { name: 'Annotate selected scripture' }).click()
  const annotation = page.getByRole('region', { name: 'Verse annotation' })
  await annotation.getByLabel('Selected passage').filter({ hasText: 'God so loved' }).waitFor()
  await page.evaluate(select)
  await page.getByRole('button', { name: 'Sermon notes for selected scripture' }).click()
  const sermon = page.getByRole('tabpanel', { name: 'Sermon notes', exact: true })
  await sermon.getByRole('button', { name: 'Insert selected scripture', exact: true }).click()
  await sermon
    .getByRole('textbox', { name: 'Sermon notes', exact: true })
    .getByText('God so loved the', { exact: false })
    .waitFor()
  await sermon.getByRole('link', { name: 'John 3:16 (KJV)', exact: true }).waitFor()
  await sermon.getByLabel('Sermon title', { exact: true }).fill('Selected passage sermon')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.reload()
  await sermon.getByRole('link', { name: 'John 3:16 (KJV)', exact: true }).waitFor()
  assert.equal(
    await sermon.getByLabel('Sermon title', { exact: true }).inputValue(),
    'Selected passage sermon'
  )
  await page.goto('/bible?book=john&chapter=3&translation=web')
  await page.getByText('Study saved in this browser', { exact: true }).first().waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#verse-16').scrollIntoViewIfNeeded()
  await page.evaluate(select)
  await page.getByRole('button', { name: 'Strong’s for selected scripture' }).click()
  await modal.getByRole('button', { name: 'loved', exact: true }).click()
  await modal.getByRole('region', { name: 'G25 dictionary entry' }).waitFor()
  await modal.getByRole('button', { name: 'Close word study' }).click()
  await modal.waitFor({ state: 'hidden' })
  await page.evaluate(select)
  await page.getByRole('button', { name: 'Ask a question about selected scripture' }).click()
  await page.getByLabel('Your question', { exact: true }).fill('A question in WEB')
  await page.getByRole('button', { name: 'Save question', exact: true }).click()
  await page.getByRole('form', { name: 'New question' }).waitFor({ state: 'hidden' })
  await page.getByText('A question in WEB', { exact: true }).waitFor()
  await page
    .locator('.study-mobile-tabs')
    .getByRole('button', { name: 'Bible', exact: true })
    .click()
  await page.getByRole('button', { name: 'View 1 question on John 3:16', exact: true }).click()
  await page.getByLabel('Add an answer', { exact: true }).waitFor()
})

test('reader toolbar stays visible while save status and chapter heading scroll', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  const positions = () =>
    page.evaluate<{ toolbar: number; title: number; status: number }>(`(() => {
    const top = (selector) => document.querySelector(selector).getBoundingClientRect().top;
    return { toolbar: top('.study-reader-toolbar'), title: top('#chapter-title'), status: top('.study-reader-save') };
  })()`)
  const before = await positions()
  await page.evaluate("document.querySelector('.study-reading').scrollTop = 450")
  const after = await positions()
  assert.closeTo(after.toolbar, before.toolbar, 1)
  assert.isBelow(after.title, before.title - 400)
  assert.isBelow(after.status, before.status - 400)
  await page.screenshot({ path: 'tmp/study-sticky-toolbar-desktop.png', fullPage: false })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(`(() => {
    const reader = document.querySelector('.study-reading');
    reader.scrollTop = 0;
    window.scrollTo(0, reader.getBoundingClientRect().top + window.scrollY + 450);
  })()`)
  const mobile = await positions()
  // The global workspace header remains above the sticky reader toolbar on mobile.
  const headerBottom = await page.evaluate<number>(
    "document.querySelector('.header--bar').getBoundingClientRect().bottom"
  )
  assert.closeTo(mobile.toolbar, headerBottom, 1)
  assert.isBelow(mobile.title, 0)
  assert.isBelow(mobile.status, 0)
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/study-sticky-toolbar-mobile.png', fullPage: false })
})

test('Q&A follows a selected chapter in continuous reading', async ({ browserContext, assert }) => {
  const page = await browserContext.visit('/bible?book=2-john&chapter=1')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Continue reading into the next chapter').check()
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Continue to 3 John 1', exact: true }).click()
  const text = page.locator('.study-continued .study-verse-text').first()
  await text.scrollIntoViewIfNeeded()
  await page.evaluate(`(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('.study-continued .study-verse-text'));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
  })()`)
  await page.getByRole('button', { name: 'Ask a question about selected scripture' }).click()
  await page.getByLabel('Your question', { exact: true }).fill('Who is Gaius?')
  await page.getByRole('button', { name: 'Save question', exact: true }).click()
  const pane = page.getByRole('tabpanel', { name: 'Notebook', exact: true })
  await pane.getByRole('button', { name: /Who is Gaius/ }).waitFor()
  await pane.getByRole('button', { name: '3 John 1', exact: true, pressed: true }).waitFor()
  assert.equal(await pane.locator('.study-question-card').count(), 1)
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.goto('/bible?book=2-john&chapter=1')
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  await pane.getByText('No notes or questions here yet.', { exact: true }).waitFor()
})

test('Notebook keeps the passage and drafts across all three tools and saves question highlights', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16')
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.evaluate(scriptureSelection(16, 4, 17, 22))
  await page.getByRole('button', { name: 'Annotate selected scripture' }).click()
  const pane = page.getByRole('tabpanel', { name: 'Notebook', exact: true })
  const actions = pane.getByRole('group', { name: 'Create in notebook' })
  const annotation = pane.getByLabel('Verse note', { exact: true })
  const question = pane.getByLabel('Your question', { exact: true })
  const quote = await pane.getByLabel('Selected passage').textContent()
  await annotation.fill('A reflection in progress')
  await actions.getByRole('button', { name: 'Ask a question' }).click()
  assert.equal(await pane.getByLabel('Question passage').textContent(), quote)
  assert.equal(await question.inputValue(), 'A reflection in progress')
  await question.fill('What does it mean to give?')
  await pane.getByRole('button', { name: 'blue highlight' }).click()
  await actions.getByRole('button', { name: 'New note' }).click()
  assert.equal(
    await pane.getByLabel('Notes', { exact: true }).inputValue(),
    'What does it mean to give?'
  )
  await pane.getByLabel('Notes', { exact: true }).fill('A linked note')
  await pane.getByRole('link', { name: 'John 3:16–17' }).waitFor()
  await pane.getByText('Saved', { exact: true }).waitFor()
  await actions.getByRole('button', { name: 'Annotate passage' }).click()
  assert.equal(await annotation.inputValue(), 'A reflection in progress')
  await actions.getByRole('button', { name: 'Ask a question' }).click()
  assert.equal(await question.inputValue(), 'What does it mean to give?')
  await pane.getByRole('button', { name: 'Save question' }).click()
  await pane.locator('.study-question-title mark').waitFor()
  await pane.getByRole('button', { name: /What does it mean to give/ }).click()
  assert.equal(await pane.locator('.study-question-card .notebook-verse').textContent(), quote)
  assert.equal(await pane.locator('.notebook-entry .notebook-verse').textContent(), quote)
  const verseColor = (verse: number) =>
    page.evaluate<string>(
      `document.querySelector('#verse-${verse} .verse-body').style.backgroundColor`
    )
  assert.equal(await verseColor(16), 'rgba(163, 200, 237, 0.35)')
  assert.equal(await verseColor(17), 'rgba(163, 200, 237, 0.35)')
  assert.equal(await verseColor(18), '')
  await page.reload()
  await page.getByRole('button', { name: 'View 1 question on John 3:17' }).click()
  await pane.getByRole('button', { name: 'blue highlight', pressed: true }).waitFor()
  await pane.getByRole('button', { name: 'green highlight' }).click()
  await pane.getByRole('button', { name: 'green highlight', pressed: true }).waitFor()
  assert.equal(await verseColor(16), 'rgba(169, 212, 161, 0.35)')
  await pane.getByLabel('Filter notebook by color').selectOption('green')
  await pane.locator('.study-question-title mark').waitFor()
  assert.equal(await pane.locator('.notebook-entry').count(), 0)
  await pane.getByRole('button', { name: /What does it mean to give/ }).click()
  await pane.getByRole('button', { name: 'None', exact: true }).click()
  await pane.locator('.study-question-title mark').waitFor({ state: 'hidden' })
  assert.equal(await verseColor(16), '')
})

test('overlapping question and annotation tags blend and only appear at their range ends', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16')
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Annotate John 3:16', exact: true }).click()
  const pane = page.getByRole('tabpanel', { name: 'Notebook', exact: true })
  await pane.getByLabel('Through verse').selectOption('17')
  await pane.getByLabel('New tag').fill('Grace')
  await pane.getByRole('button', { name: 'Add tag' }).click()
  await pane.getByRole('button', { name: 'Save annotation' }).click()
  await pane.getByRole('region', { name: 'Verse annotation' }).waitFor({ state: 'hidden' })
  await page.locator('#verse-17 .study-verse-tag').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(17, 4, 18, 18))
  await page.getByRole('button', { name: 'Ask a question about selected scripture' }).click()
  const form = pane.getByRole('form', { name: 'New question' })
  await form.getByLabel('Your question').fill('Who receives this gift?')
  await form.getByLabel('New tag').fill('Love')
  await form.getByLabel('Tag color').fill('#ffd398')
  await form.getByRole('button', { name: 'Add tag' }).click()
  await form.getByRole('button', { name: 'Save question' }).click()
  await pane.getByLabel('Add an answer').waitFor()
  await page.reload()
  const chips = (n: number) => page.locator(`#verse-${n} .study-verse-tag`)
  const style = (n: number, key: string) =>
    page.evaluate<string>(`document.querySelector('#verse-${n} .verse-body').style.${key}`)
  await chips(18).waitFor()
  assert.equal(await chips(16).count(), 0)
  assert.deepEqual(await chips(17).allTextContents(), ['Grace'])
  assert.deepEqual(await chips(18).allTextContents(), ['Love'])
  assert.equal(await style(16, 'backgroundColor'), 'rgba(169, 212, 161, 0.35)')
  assert.include(await style(17, 'backgroundImage'), 'linear-gradient')
  assert.include(await style(17, 'backgroundImage'), 'rgba(169, 212, 161, 0.35)')
  assert.include(await style(17, 'backgroundImage'), 'rgba(255, 211, 152, 0.35)')
  assert.equal(await style(18, 'backgroundColor'), 'rgba(255, 211, 152, 0.35)')
  await chips(18).click()
  const body = pane.locator('.study-question-body')
  await body.getByRole('button', { name: 'Grace' }).click()
  await chips(18).filter({ hasText: 'Grace' }).waitFor()
  assert.equal(await style(18, 'backgroundImage'), await style(17, 'backgroundImage'))
  assert.equal(await chips(17).count(), 1)
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.reload()
  await chips(18).nth(1).waitFor()
  assert.deepEqual(await chips(18).allTextContents(), ['Grace', 'Love'])
  await page.evaluate("document.querySelector('#verse-17').scrollIntoView({block:'center'})")
  await page.screenshot({ path: 'tmp/reader-tag-overlap.png' })
  await chips(17).click()
  await pane.getByRole('heading', { name: 'Edit annotation' }).waitFor()
}).timeout(30000)

test('phone can tap Bible immediately after saving a question and return to the same verse', async ({
  browser,
  assert,
  cleanup,
}) => {
  const page = await browser.newPage({
    baseURL: `http://${process.env.HOST}:${process.env.PORT}`,
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  })
  cleanup(() => page.close())
  await page.goto('/bible?book=john&chapter=3&verse=16')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  const verse = page.locator('#verse-16')
  await page.evaluate("document.querySelector('#verse-16').scrollIntoView({block:'center'})")
  const before = (await verse.boundingBox())!.y
  await page.evaluate(scriptureSelection(16, 0, 16, 32))
  await page.getByRole('button', { name: 'Ask a question about selected scripture' }).click()
  const pane = page.locator('#study-tool-panel-qa')
  await pane.getByLabel('Your question').fill('What does love mean?')
  await pane.getByRole('button', { name: 'Save question' }).click()
  await pane.getByLabel('Add an answer').waitFor()
  await page.screenshot({ path: 'tmp/phone-after-question.png' })
  const tab = page.locator('.study-mobile-tabs button')
  const box = (await tab.boundingBox())!
  assert.isAtLeast(box.y, 60)
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await verse.waitFor({ timeout: 2000 })
  await page.waitForFunction(
    `Math.abs(document.querySelector('#verse-16').getBoundingClientRect().y - ${before}) < 3`,
    undefined,
    { timeout: 2000 }
  )
}).timeout(30000)

test('a note typed immediately before switching fills empty question and annotation drafts', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.getByRole('tab', { name: 'Notebook', exact: true }).click()
  const pane = page.locator('#study-tool-panel-qa')
  await pane.getByRole('button', { name: 'New note' }).click()
  await pane.getByLabel('Notes', { exact: true }).fill('Carry this text')
  await pane.getByRole('button', { name: 'Ask a question', exact: true }).click()
  assert.equal(await pane.getByLabel('Your question').inputValue(), 'Carry this text')
  await pane.getByRole('button', { name: 'Annotate passage' }).click()
  assert.equal(await pane.getByLabel('Verse note').inputValue(), 'Carry this text')
  await pane.getByLabel('Verse note').fill('Different draft')
  await pane.getByRole('button', { name: 'New note' }).click()
  assert.equal(await pane.getByLabel('Notes', { exact: true }).inputValue(), 'Carry this text')
}).timeout(30000)
