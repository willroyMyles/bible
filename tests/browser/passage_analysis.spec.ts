import { test } from '@japa/runner'
import { scriptureSelection } from '../helpers/scripture_selection.js'

test('analysis follows passages, supports keyboard navigation, and fits mobile', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('button', { name: 'Analyze passage John 3:1', exact: true }).click()
  const pane = page.getByRole('tabpanel', { name: 'Analysis', exact: true })
  await pane.getByRole('heading', { name: 'Who is the writer?', exact: true }).waitFor()
  for (const heading of [
    'Who is the audience?',
    'What is the writer trying to convey?',
    'When is this taking place?',
    'Where is this taking place?',
    'Why is this happening?',
  ]) {
    assert.equal(await pane.getByRole('heading', { name: heading, exact: true }).count(), 1)
  }
  assert.include(await pane.textContent(), 'Nicodemus')
  assert.include(await pane.textContent(), 'at night')
  assert.isTrue(
    await page.evaluate<boolean>(`(() => {
    const header = document.querySelector('.study-tools-header').getBoundingClientRect();
    return [...document.querySelectorAll('.study-tools-tabs button')].every(button => button.getBoundingClientRect().bottom <= header.bottom);
  })()`)
  )
  await page.screenshot({ path: 'tmp/passage-analysis-desktop.png', fullPage: false })
  await pane.getByLabel('Passage to analyze').selectOption('1')
  await pane.getByRole('heading', { name: 'John 3:22–36', exact: true }).waitFor()
  assert.include(await pane.textContent(), 'Aenon')
  assert.notInclude(await pane.locator('.reader-analysis__note').textContent(), 'Nicodemus')
  await pane.getByRole('button', { name: 'Analyze previous passage', exact: true }).click()
  await pane.getByRole('heading', { name: 'John 3:1–21', exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Analysis', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('tabpanel', { name: 'Explainer', exact: true }).waitFor()
  await page.keyboard.press('ArrowLeft')
  await pane.getByRole('heading', { name: 'John 3:1–21', exact: true }).waitFor()
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await page.getByRole('tab', { name: 'Analysis', exact: true }).click()
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
    )
  }
  await pane.getByRole('heading', { name: 'Analysis', exact: true }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'tmp/passage-analysis-mobile.png', fullPage: false })
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click()
  await pane.getByRole('heading', { name: 'Analysis', exact: true }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'tmp/passage-analysis-mobile-dark.png', fullPage: false })
})

test('continuous chapters analyze their own passage, not the initial chapter', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=1')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Continue reading into the next chapter').check()
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Continue to Genesis 2', exact: true }).click()
  await page
    .locator('.study-continued')
    .getByRole('button', { name: 'Analyze passage Genesis 2:1', exact: true })
    .click()
  const pane = page.getByRole('tabpanel', { name: 'Analysis', exact: true })
  await pane.getByRole('heading', { name: 'Who is the writer?', exact: true }).waitFor()
  assert.match((await pane.locator('.reader-analysis__reference').textContent())!, /^Genesis 2:/)
  assert.include(await pane.textContent(), 'Eden')
})

test('selected verses, retry, chapter changes, and translation changes keep the correct reference', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByText('Study saved in this browser', { exact: true }).first().waitFor()
  await page.locator('#verse-16').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(16, 4, 17, 20))
  await page.route('**/bible/analysis?**', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
  )
  await page.getByRole('button', { name: 'Analyze selected scripture', exact: true }).click()
  const pane = page.getByRole('tabpanel', { name: 'Analysis', exact: true })
  await pane.getByRole('alert').waitFor()
  await page.unroute('**/bible/analysis?**')
  await pane.getByRole('button', { name: 'Try again', exact: true }).click()
  await pane.getByRole('heading', { name: 'John 3:16–17', exact: true }).waitFor()
  assert.include(await pane.getByLabel('Passage to analyze').textContent(), 'Selected verses')
  await page.getByRole('button', { name: 'Next chapter: John 4', exact: true }).click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Analysis', exact: true }).click()
  await pane.getByRole('heading', { name: 'Who is the writer?', exact: true }).waitFor()
  assert.match((await pane.locator('.reader-analysis__reference').textContent())!, /^John 4:/)
  assert.equal(await pane.getByRole('heading', { name: 'John 3:16–17', exact: true }).count(), 0)
  await page.getByLabel('Translation', { exact: true }).selectOption('bsb')
  await page.getByRole('tab', { name: 'Analysis', exact: true }).click()
  await pane.getByRole('heading', { name: 'Who is the writer?', exact: true }).waitFor()
  assert.match((await pane.locator('.reader-analysis__reference').textContent())!, /^John 4:/)
})
