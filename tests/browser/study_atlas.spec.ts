import { test } from '@japa/runner'

test('study atlas supports search, distinct identities, aliases, citations, and passage return', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?reference=Luke%202%3A4-7#verse-4')
  await page.locator('.bible-study-atlas summary').click()
  await page.getByRole('link', { name: 'Joseph — Husband of Mary', exact: true }).click()
  await page.getByRole('heading', { name: 'Joseph', exact: true }).waitFor()
  await page.getByRole('heading', { name: 'Family connections' }).waitFor()
  assert.isTrue(
    await page.getByText('This is not a biological-parent link.', { exact: false }).isVisible()
  )
  await page.getByRole('link', { name: 'Joseph — Son of Jacob and Rachel', exact: true }).waitFor()
  const citation = page
    .locator('.atlas-article')
    .getByRole('link', { name: 'Matthew 1:18-25', exact: true })
    .first()
  await citation.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').waitFor()
  await page.getByRole('heading', { name: 'Matthew 1', exact: true }).waitFor()
  await page.keyboard.press('Escape')
  assert.isFalse(await page.getByRole('dialog').isVisible())
  assert.isTrue(
    await page.evaluate<boolean>("document.activeElement?.textContent === 'Matthew 1:18-25'")
  )
  await page.getByRole('link', { name: 'Return to Luke 2:4-7', exact: true }).click()
  await page.getByRole('heading', { name: 'Luke 2', exact: true }).waitFor()
  assert.equal(await page.locator('.bible-verse--highlighted').count(), 4)
  await page.getByRole('link', { name: 'Study atlas', exact: true }).click()
  await page.getByLabel('Search entries').fill('Joseph')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await page
    .locator('.atlas-entry-name')
    .filter({ hasText: /^Joseph$/ })
    .first()
    .waitFor()
  assert.equal(
    await page
      .locator('.atlas-entry-name')
      .filter({ hasText: /^Joseph$/ })
      .count(),
    2
  )
  await page.getByLabel('Search entries').fill('Abram')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.getByRole('link', { name: 'Abraham', exact: true }).click()
  await page.getByRole('heading', { name: 'Verified aliases' }).waitFor()
  await page.getByRole('link', { name: 'Genesis 17:5', exact: true }).waitFor()
  await page.goBack()
  assert.equal(await page.getByLabel('Search entries').inputValue(), 'Abram')
})

test('maps, chronology, mobile layout, dark theme, and empty coverage remain usable', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas?view=map&passage=Luke%202')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByLabel('Journey', { exact: true }).selectOption('luke-two')
  await page.getByRole('heading', { name: 'The family’s journey in Luke 2', exact: true }).waitFor()
  assert.equal(await page.locator('.atlas-stops li').count(), 4)
  await page.getByRole('heading', { name: 'Map text alternative' }).waitFor()
  assert.isTrue(
    await page.getByText('No coordinate is plotted because', { exact: false }).isVisible()
  )
  await page.screenshot({ path: 'tmp/study-atlas-map-desktop.png', fullPage: true })
  await page.getByLabel('Event', { exact: true }).selectOption('sinai-covenant')
  await page.getByText('This event has no reviewed coordinates.', { exact: false }).waitFor()
  await page.getByRole('link', { name: 'Timeline', exact: true }).click()
  await page.getByLabel('Chronology model').selectOption('historical')
  await page.getByText('587 or 586 BCE · disputed year', { exact: true }).waitFor()
  await page.getByText('27 BCE–14 CE · reign dates', { exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/study-atlas-timeline-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('link', { name: 'Maps & journeys', exact: true }).click()
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/study-atlas-map-mobile.png', fullPage: true })
  await page.getByRole('link', { name: 'Dictionary & people', exact: true }).click()
  await page.getByLabel('Search entries').fill('zzzz-no-entry')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.getByRole('heading', { name: 'No reviewed entries match' }).waitFor()
  await page.getByRole('link', { name: 'Browse all entries', exact: true }).click()
  await page.getByRole('link', { name: 'Mary', exact: true }).click()
  await page.getByRole('heading', { name: 'Family connections' }).waitFor()
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/study-atlas-entry-mobile.png', fullPage: true })
  await page.getByRole('button', { name: /Switch to dark/ }).click()
  await page.screenshot({ path: 'tmp/study-atlas-entry-dark.png', fullPage: true })
})
