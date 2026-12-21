import { test } from '@japa/runner'

test('study atlas supports search, distinct identities, aliases, citations, and passage return', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?reference=Luke%202%3A4-7#verse-4')
  await page
    .locator('#verse-4')
    .getByRole('button', { name: 'Explain Joseph', exact: true })
    .click()
  await page
    .getByRole('tabpanel', { name: 'Explainer', exact: true })
    .getByRole('link', { name: 'Open full study entry', exact: true })
    .click()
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
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.isTrue(
    await page.evaluate<boolean>("document.activeElement?.textContent === 'Matthew 1:18-25'")
  )
  await page.getByRole('link', { name: 'Return to Luke 2:4', exact: true }).click()
  await page.getByRole('heading', { name: 'Luke 2', exact: true }).waitFor()
  assert.equal(await page.locator('.bible-verse--highlighted').count(), 1)
  await page.getByRole('link', { name: 'Study atlas', exact: true }).click()
  await page.getByLabel('Search entries').fill('Joseph')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await page
    .locator('.atlas-entry-name')
    .filter({ hasText: /^Joseph$/ })
    .first()
    .waitFor()
  assert.isAtLeast(
    await page
      .locator('.atlas-entry-name')
      .filter({ hasText: /^Joseph$/ })
      .count(),
    10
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
  assert.equal(await page.locator('.atlas-map__point').count(), 3)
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
  await page.getByRole('region', { name: 'Dictionary entries' }).waitFor()
  await page.getByLabel('Search entries').fill('zzzz-no-entry')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.getByRole('heading', { name: 'No entries match' }).waitFor()
  await page.getByRole('link', { name: 'Browse all entries', exact: true }).click()
  await page.locator('.atlas-entry-name').first().waitFor()
  await page.getByLabel('Search entries').fill('Mary')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.locator('.atlas-entry-name[href^="/atlas/mary-jesus"]').click()
  await page.getByRole('heading', { name: 'Family connections' }).waitFor()
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/study-atlas-entry-mobile.png', fullPage: true })
  await page.getByRole('button', { name: /Switch to dark/ }).click()
  await page.screenshot({ path: 'tmp/study-atlas-entry-dark.png', fullPage: true })
})

test('Theographic entries, pagination, dictionary, world locations, and chronology are browsable', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas?kind=person&passage=Acts%2016')
  await page.getByRole('link', { name: 'Next page', exact: true }).click()
  await page.getByText(/Page 2 of/).waitFor()
  assert.include(page.url(), 'passage=Acts')
  await page.getByLabel('Search entries').fill('Paul')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await page.getByRole('link', { name: 'Paul', exact: true }).click()
  await page.getByRole('heading', { name: 'Theographic record' }).waitFor()
  await page.getByText('Easton’s dictionary', { exact: true }).click()
  assert.isTrue(await page.getByText('M. G. Easton, 1897', { exact: false }).isVisible())
  await page.getByRole('link', { name: 'Return to Acts 16', exact: true }).waitFor()
  await page.goto('/atlas?view=map&search=Rome')
  await page.getByLabel('Study entry locations', { exact: true }).check()
  await page.locator('.atlas-map__point').first().waitFor()
  assert.isAbove(await page.locator('.atlas-map__point').count(), 0)
  await page
    .locator('.atlas-place-list')
    .getByRole('link', { name: /^Rome —/ })
    .waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/study-atlas-theographic-map-mobile.png', fullPage: true })
  await page.goto('/atlas?view=timeline')
  await page.getByLabel('Chronology model').selectOption('theographic')
  await page.getByText('4004 BCE · Theographic chronology', { exact: true }).first().waitFor()
  assert.equal(await page.locator('.atlas-timeline > li').count(), 30)
  await page.getByRole('button', { name: 'Show more events', exact: true }).click()
  assert.equal(await page.locator('.atlas-timeline > li').count(), 60)
  await page.goto('/atlas?search=Paul')
  await page.getByRole('link', { name: 'Paul', exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/study-atlas-theographic-search-mobile.png', fullPage: true })
})

test('OpenBible places overlay supports search, alternatives, passage links, and layer controls', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas?view=map&search=Rome')
  await page.locator('.atlas-map__bible-point').first().waitFor()
  assert.equal(await page.locator('.atlas-map__bible-point').count(), 1)
  await page.locator('.leaflet-tile-loaded').first().waitFor({ timeout: 15000 })
  await page.locator('.atlas-map__bible-point').click()
  await page.getByRole('region', { name: 'Selected Bible place' }).waitFor()
  await page.getByRole('link', { name: 'View location evidence on OpenBible.info' }).waitFor()
  await page
    .locator('.atlas-map-selection')
    .getByRole('link', { name: 'Acts 2:10', exact: true })
    .click()
  await page.getByRole('dialog').waitFor()
  await page.keyboard.press('Escape')
  await page.getByLabel('Bible places · OpenBible.info').uncheck()
  await page.getByText('No mapped places match these filters.', { exact: false }).waitFor()
  assert.equal(await page.locator('.atlas-map__bible-point').count(), 0)
  await page.getByLabel('Bible places · OpenBible.info').check()
  await page.getByLabel('Region', { exact: true }).selectOption('galilee')
  await page.getByText('No mapped places match these filters.', { exact: false }).waitFor()
  await page.goto('/atlas?view=map&search=Mount%20Sinai')
  await page.locator('.atlas-map__bible-point').first().waitFor()
  assert.equal(await page.locator('.atlas-map__bible-point').count(), 2)
  await page.getByLabel('Alternative locations', { exact: true }).check()
  await page.getByText('28 OpenBible locations.', { exact: false }).waitFor()
  assert.equal(await page.locator('.atlas-map__bible-point').count(), 28)
  await page
    .getByRole('button', { name: /Mount Sinai/ })
    .first()
    .click()
  await page
    .locator('.atlas-map-selection')
    .getByText('Uncertain identification', { exact: false })
    .waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.evaluate(`(async () => {
    await new Promise(resolve => setTimeout(resolve, 350)) // Leaflet debounces viewport resize.
    await Promise.all(Array.from(document.querySelectorAll('.atlas-basemap img.leaflet-tile')).map(image => image.decode().catch(() => {})))
  })()`)
  await page.locator('.atlas-map').screenshot({ path: 'tmp/study-atlas-openbible-mobile.png' })
  await page.goto('/atlas?view=map&passage=Luke%202&scope=passage')
  await page.getByRole('button', { name: /^Bethlehem/ }).waitFor()
  await page.getByRole('link', { name: 'Return to Luke 2', exact: true }).waitFor()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.locator('.leaflet-tile-loaded').first().waitFor({ timeout: 15000 })
  await page.evaluate(`(async () => {
    await new Promise(resolve => setTimeout(resolve, 350)) // Leaflet debounces viewport resize.
    await Promise.all(Array.from(document.querySelectorAll('.atlas-basemap img.leaflet-tile')).map(image => image.decode().catch(() => {})))
  })()`)
  await page.locator('.atlas-map').screenshot({ path: 'tmp/study-atlas-openbible-desktop.png' })
})

test('numbered journey stops keep the route and map position through study visits', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas?view=map')
  await page.setViewportSize({ width: 375, height: 812 })
  const journey = page.getByLabel('Journey', { exact: true })
  await journey.selectOption('luke-two')
  const bethlehem = page.getByRole('button', { name: 'Bethlehem · Stop 2' })
  const jerusalem = page.getByRole('button', { name: 'Jerusalem · Stop 3' })
  await page.getByRole('button', { name: 'Nazareth · Stops 1, 4' }).waitFor()
  const first = await bethlehem.boundingBox()
  const second = await jerusalem.boundingBox()
  assert.isTrue(!!first && !!second && first.x + first.width <= second.x)
  const scale = page.locator('.leaflet-control-scale-line')
  const initialScale = await scale.innerText()
  await page.getByRole('button', { name: 'Show stop 2 on map' }).click()
  const entry = page.getByRole('link', { name: 'Open study entry: Bethlehem' })
  await entry.waitFor()
  // Inertia debounces scroll recording after the itinerary centers the map.
  await page.waitForFunction('scrollY > 0 && history.state.documentScrollPosition?.top === scrollY')
  const focusedScale = await scale.innerText()
  assert.notEqual(focusedScale, initialScale)
  const focusedPin = await bethlehem.boundingBox()
  await entry.click()
  await page.getByRole('heading', { name: 'Bethlehem', exact: true }).waitFor()
  await page.goBack()
  await bethlehem.waitFor()
  assert.equal(await journey.inputValue(), 'luke-two')
  assert.equal(await scale.innerText(), focusedScale)
  const restoredPin = await bethlehem.boundingBox()
  assert.closeTo(restoredPin!.x, focusedPin!.x, 2)
  assert.closeTo(restoredPin!.y, focusedPin!.y, 2)
  await page.getByRole('link', { name: 'Luke 2:4-7', exact: true }).first().click()
  await page.getByRole('link', { name: 'Open in Bible reader' }).click()
  await page.locator('#verse-4').waitFor()
  await page.goBack()
  await bethlehem.waitFor()
  assert.equal(await journey.inputValue(), 'luke-two')
  assert.equal(await scale.innerText(), focusedScale)
  await page.getByRole('button', { name: 'Fit all places' }).click()
  await jerusalem.click()
  await page.getByRole('link', { name: 'Open study entry: Jerusalem' }).waitFor()
  await page.getByRole('link', { name: 'Explore more journeys in 3D' }).click()
  await page.getByLabel('Find a person or journey').fill('Moses', { timeout: 15000 })
  await page.locator('.lrow').filter({ hasText: 'Moses from Egypt to Moab' }).waitFor()
}).timeout(30000)
