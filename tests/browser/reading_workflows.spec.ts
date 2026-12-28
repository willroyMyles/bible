import { test } from '@japa/runner'

test('home jump, mobile picker, annotations and focus keep the reader on the same verse', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/')
  await page.setViewportSize({ width: 375, height: 812 })
  const jump = page.getByRole('combobox', { name: 'Jump to passage' })
  await jump.fill('John 2:16')
  await jump.press('Enter')
  await page.waitForURL(/book=john&chapter=2&translation=kjv&verse=16/)
  await page.waitForFunction(
    "document.getElementById('verse-16')?.getBoundingClientRect().top < 550"
  )
  const row = page.locator('.study-tools-header')
  const chapters = row.getByRole('button', { name: 'Expand books panel' })
  const bible = row.getByRole('button', { name: 'Bible', exact: true })
  await chapters.waitFor()
  assert.equal(await bible.count(), 0)
  await chapters.click()
  await page.locator('#bible-books-list [aria-current=page]:focus').waitFor()
  assert.equal(await chapters.count(), 0)
  await page.getByRole('link', { name: 'John 3', exact: true }).click()
  await page.locator('#bible-books-list').waitFor({ state: 'hidden' })
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  await page.waitForFunction("location.search.indexOf('verse=') < 0")
  await page.waitForFunction("document.querySelector('.bible-books').getAnimations().length === 0")
  const chapterX = (await chapters.boundingBox())!.x
  await row.getByRole('button', { name: 'Expand study pane' }).click()
  assert.equal((await chapters.boundingBox())!.x, chapterX)
  const bibleX = (await bible.boundingBox())!.x
  assert.isAbove(bibleX, chapterX)
  await page.evaluate("document.querySelector('.study-tools-tabs').scrollLeft = 500")
  assert.equal((await bible.boundingBox())!.x, bibleX)
  assert.isTrue(
    await page.evaluate<boolean>(`[...document.querySelectorAll(
    '.header--bar .header__right > button, .study-tools-header button, .study-reader-toolbar button, .parallel-picker'
  )].every(button => getComputedStyle(button).borderWidth === '0px')`)
  )
  await chapters.click()
  assert.equal(await chapters.count(), 0)
  assert.equal((await bible.boundingBox())!.x, chapterX)
  await page.locator('.bible-books').getByRole('button', { name: 'Collapse books panel' }).click()
  await row.getByRole('button', { name: 'Collapse study pane' }).click()
  assert.equal(await bible.count(), 0)
  assert.equal((await chapters.boundingBox())!.x, chapterX)
  await page.evaluate("document.querySelector('#verse-16').scrollIntoView({block:'center'})")
  await page.waitForFunction(
    "document.getElementById('verse-16').getBoundingClientRect().top > 200 && document.getElementById('verse-16').getBoundingClientRect().top < 550"
  )
  const y = (await page.locator('#verse-16').boundingBox())!.y
  await page.getByRole('button', { name: 'Annotate John 3:16', exact: true }).click()
  await page.getByLabel('Verse note', { exact: true }).fill('My reflection')
  await page.getByRole('button', { name: 'Save annotation' }).click()
  await page.getByLabel('Verse note', { exact: true }).waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Bible', exact: true }).click()
  const focus = page.getByRole('button', { name: 'Focus reading' })
  for (const action of ['return', 'enter', 'exit']) {
    if (action !== 'return') await focus.click()
    await page.waitForFunction(
      `Math.abs(document.getElementById('verse-16').getBoundingClientRect().top - ${y}) < 5`
    )
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth')
    )
  }
})

test('chapter notes open from Notebook and can be revised without leaving the library', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?reference=John%203%3A16')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Annotate John 3:16', exact: true }).click()
  const note = page.getByLabel('Verse note', { exact: true })
  await note.fill('First reflection')
  await page.getByRole('button', { name: 'Save annotation' }).click()
  await note.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Global notebook' }).click()
  await page.getByRole('link', { name: '1 annotation in this chapter' }).click()
  await page.getByRole('button', { name: 'Edit annotation' }).click()
  await note.fill('Revised reflection')
  await page.getByRole('button', { name: 'Save annotation' }).click()
  await note.waitFor({ state: 'hidden' })
  await page.reload()
  await page.getByText('Revised reflection', { exact: true }).waitFor()
  await page.getByRole('tab', { name: 'All notes' }).click()
  const result = page.locator('article').filter({ hasText: 'Revised reflection' })
  assert.include(await result.locator('blockquote').innerText(), 'For God so loved')
  await result.getByText('Revised reflection', { exact: true }).waitFor()
})

test('word study explains split verbs and offers background separately', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16')
  await page.getByRole('button', { name: 'Strong’s word study', exact: true }).click()
  const verse = page.locator('#verse-16')
  const dialog = page.getByRole('dialog')
  for (const word of ['should', 'perish']) {
    await verse.getByRole('button', { name: 'Study ' + word + ': G622' }).click()
    assert.equal(await dialog.locator('.strong-context mark').textContent(), 'should not perish')
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
  await verse.getByRole('button', { name: /Study God/ }).click()
  await dialog.getByRole('link', { name: 'Explore G2316 occurrences' }).waitFor()
  await dialog.getByRole('button', { name: 'Explore background for God' }).click()
  const panel = page.getByRole('tabpanel', { name: 'Explainer' })
  assert.equal(await panel.locator('h2').first().innerText(), 'God')
  assert.notInclude(await panel.innerText(), 'DQ-')
})

test('online phrase search stays in BSB and cross-reference action uses a valid reference', async ({
  browserContext,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=1&translation=bsb')
  const search = page.getByRole('combobox', { name: 'Search all tabs or jump to a verse' })
  for (const key of ['Enter', 'Alt+Enter']) {
    await page.getByRole('button', { name: 'Global search', exact: true }).click()
    await search.fill('love is patient')
    await page
      .getByRole('option', { name: /1 Corinthians 13:4/ })
      .first()
      .waitFor()
    await search.press(key)
    if (key === 'Enter')
      await page.waitForURL(/book=1-corinthians&chapter=13&translation=bsb&verse=4/)
    else {
      await page.waitForURL(/cross-references\?verse=/)
      await page.getByRole('heading', { name: '1 Corinthians 13:4', exact: true }).first().waitFor()
    }
  }
})

test('a KJV-only search result requires choosing to show another translation', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=1&translation=bsb')
  await page.getByRole('button', { name: 'Global search', exact: true }).click()
  const search = page.getByRole('combobox', { name: 'Search all tabs or jump to a verse' })
  await search.fill('thou shalt not covet')
  const fallback = page.getByRole('option', { name: /Show KJV matches/ })
  await fallback.waitFor()
  const verse = page.getByRole('option', { name: /Exodus 20:17/ }).first()
  assert.isFalse(await verse.isVisible())
  await fallback.click()
  await verse.waitFor()
  assert.include(page.url(), 'translation=bsb')
  await verse.click()
  await page.waitForURL(/book=exodus&chapter=20&translation=kjv&verse=17/)
})
