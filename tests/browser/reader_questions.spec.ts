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
  assert.equal(await actions.getByRole('button').count(), 8)
  await page.screenshot({ path: 'tmp/qa-selection-popup.png', fullPage: false })
  await actions.getByRole('button', { name: 'Ask a question about selected scripture' }).click()
  const pane = page.getByRole('tabpanel', { name: 'Q&A', exact: true })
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
  await page.getByRole('tab', { name: 'Sermon notes', exact: true }).click()
  await page.getByRole('tab', { name: 'Q&A', exact: true }).click()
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
  await page.getByRole('tab', { name: 'Q&A', exact: true }).click()
  await pane.getByText('0 questions', { exact: true }).waitFor()
  assert.equal(await pane.locator('.study-question-card').count(), 0)
  await page.goto('/bible?book=john&chapter=4')
  await page.getByRole('tab', { name: 'Q&A', exact: true }).click()
  await pane.getByText('0 questions', { exact: true }).waitFor()
  await page.goto('/study-notes')
  await page.getByRole('tab', { name: 'Q&A', exact: true }).click()
  const library = page.getByRole('tabpanel', { name: 'Q&A', exact: true })
  await library.getByLabel('Search Q&A').fill('whole world')
  await library.getByText('What does this passage teach about love?', { exact: true }).waitFor()
  await library.getByLabel('Search Q&A').fill('no matching question')
  await library.getByText('No questions match your search.', { exact: true }).waitFor()
  await library.getByLabel('Search Q&A').fill('')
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
  await page.getByRole('tab', { name: 'Q&A', exact: true }).click()
  await library.getByRole('button', { name: /What does this passage/ }).click()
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
  const pane = page.getByRole('tabpanel', { name: 'Q&A', exact: true })
  await pane.getByRole('button', { name: /Who is Gaius/ }).waitFor()
  await pane
    .getByText('Your questions from 3 John 1, saved in this browser.', { exact: true })
    .waitFor()
  assert.equal(await pane.locator('.study-question-card').count(), 1)
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.goto('/bible?book=2-john&chapter=1')
  await page.getByRole('tab', { name: 'Q&A', exact: true }).click()
  await pane.getByText('0 questions', { exact: true }).waitFor()
})
