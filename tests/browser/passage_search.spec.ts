import { test } from '@japa/runner'

test('passage autocomplete navigates books, chapters and verses with keyboard and pointer', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=1&translation=web')
  const search = page.getByRole('combobox', { name: 'Jump to passage' })
  await search.fill('rev')
  await page
    .getByRole('listbox', { name: 'Passage suggestions' })
    .getByRole('option', { name: 'Revelation', exact: true })
    .click()
  await page.getByRole('heading', { name: 'Revelation 1', exact: true }).waitFor()
  await search.fill('1 cor 13')
  await search.press('Enter')
  await page.getByRole('heading', { name: '1 Corinthians 13', exact: true }).waitFor()
  await search.fill('John 3:1')
  await search.press('ArrowDown')
  await page.getByRole('option', { name: 'John 3:10', exact: true, selected: true }).waitFor()
  await search.press('Enter')
  await page.waitForURL(/book=john&chapter=3&translation=web&verse=10/)
  assert.equal(await page.getByLabel('Translation', { exact: true }).inputValue(), 'web')
  await search.fill('John 999')
  await page.getByText('No matching passage. Try John 3:16.').waitFor()
  assert.equal(
    await page.getByRole('listbox', { name: 'Passage suggestions' }).getByRole('option').count(),
    0
  )
  await search.fill('John 3:999')
  assert.equal(
    await page.getByRole('listbox', { name: 'Passage suggestions' }).getByRole('option').count(),
    0
  )
  await search.press('Escape')
  assert.equal(await search.getAttribute('aria-expanded'), 'false')
  await search.fill('psal')
  await page.screenshot({ path: 'tmp/passage-search-autocomplete.png' })
}).timeout(30000)

test('passage suggestions respect omitted verse numbers in the selected translation', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=acts&chapter=8&translation=rv')
  const search = page.getByRole('combobox', { name: 'Jump to passage' })
  await search.fill('Acts 8:37')
  await page.getByText('No matching passage. Try John 3:16.').waitFor()
  assert.equal(
    await page.getByRole('listbox', { name: 'Passage suggestions' }).getByRole('option').count(),
    0
  )
  await search.fill('Acts 8:40')
  await search.press('Enter')
  await page.waitForURL(/book=acts&chapter=8&translation=rv&verse=40/)
  await page.locator('#verse-40').waitFor()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.goto('/')
  await page.getByRole('link', { name: /Continue Acts 8/ }).waitFor()
  await search.fill('Acts 8:37')
  await page.getByText('No matching passage. Try John 3:16.').waitFor()
  await search.fill('Acts 8:40')
  await page.getByRole('option', { name: 'Acts 8:40' }).waitFor()
}).timeout(30000)

test('pane header controls align and the reader fits narrow screens', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Cross-references', exact: true }).click()
  for (const width of [1440, 1920, 1280]) {
    await page.setViewportSize({ width, height: 1000 })
    const controls = [
      page.getByRole('combobox', { name: 'Jump to passage' }),
      page.getByLabel('Translation', { exact: true }),
      page.getByRole('searchbox', { name: 'Search chapter' }),
      page.locator('.strong-toggle'),
      page.getByRole('tab', { name: 'Cross-references', exact: true }),
      page.getByRole('button', { name: 'Collapse study pane' }),
    ]
    const boxes = await Promise.all(controls.map((control) => control.boundingBox()))
    for (const box of boxes)
      assert.approximately(box!.y + box!.height / 2, boxes[0]!.y + boxes[0]!.height / 2, 1)
  }
  assert.equal(
    await page
      .locator('.study-reader-toolbar')
      .getByRole('button', { name: 'Cross-references', exact: true })
      .count(),
    0
  )
  assert.equal(await page.getByRole('link', { name: 'My study', exact: true }).count(), 0)
  await page.screenshot({ path: 'tmp/passage-search-desktop.png' })
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
    )
    const search = page.getByRole('combobox', { name: 'Jump to passage' })
    await search.click()
    await search.fill('John 3:16')
    await page
      .getByRole('listbox', { name: 'Passage suggestions' })
      .getByRole('option', { name: 'John 3:16', exact: true })
      .waitFor()
    await search.press('Escape')
  }
  await page.screenshot({ path: 'tmp/passage-search-mobile.png', fullPage: true })
}).timeout(30000)
