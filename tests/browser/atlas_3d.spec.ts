import { test } from '@japa/runner'
import { scriptureSelection } from '../helpers/scripture_selection.js'

test('3D atlas preserves passage context and opens local KJV verses', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas?passage=Luke%202%3A4-7')
  await page.getByRole('link', { name: '3D atlas' }).click()
  await page.getByRole('slider', { name: 'Year' }).waitFor()
  assert.equal(await page.locator('#spanY').textContent(), '6 BC')
  await page.getByRole('button', { name: 'Atlas menu' }).click()
  assert.equal(
    await page.getByRole('link', { name: 'Study atlas', exact: true }).getAttribute('href'),
    '/atlas?passage=Luke+2%3A4-7'
  )
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByLabel('Find a place').fill('Jebus')
  await page.locator('.lrow').filter({ hasText: 'Jerusalem' }).click()
  await page.locator('.vrow').first().click()
  await page.locator('#verse-18').waitFor()
  assert.include(page.url(), '/bible?reference=Genesis%2014%3A18&translation=kjv#verse-18')
})

test('3D atlas follows journeys and measures between places', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas-3d/')
  await page.getByRole('button', { name: 'Journeys', exact: true }).click()
  await page.locator('.lrow').filter({ hasText: 'The Exodus' }).click()
  await page.getByRole('button', { name: 'Follow the journey' }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  assert.include(await page.locator('.follow').innerText(), 'Succoth (Egypt)')
  await page.locator('.stop-story .study-text').waitFor()
  assert.include(await page.locator('.stop-story').innerText(), 'Rameses to Succoth')
  assert.include(await page.locator('.stop-summary').textContent(), 'Proposed site')
  await page.getByRole('button', { name: 'Play journey' }).click()
  await page.locator('.follow').filter({ hasText: 'Etham' }).waitFor({ timeout: 25000 })
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('button', { name: 'Measure', exact: true }).click()
  for (const place of ['Jerusalem', 'Jericho']) {
    await page.getByLabel('Add a place to measure').fill(place)
    await page.locator('.lrow').first().click()
  }
  assert.include(await page.locator('.total').innerText(), '24 km')
  assert.include(await page.locator('.elevation').innerText(), 'walking hours')
  assert.equal(await page.locator('.elevation svg path').count(), 1)
  await page.getByRole('button', { name: 'Start over' }).click()
  assert.equal(await page.locator('.total').count(), 0)
})

test('map the selected range on a phone and return to the same translation and verses', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=luke&chapter=2&translation=bsb')
  await page.getByText('Saved in this browser', { exact: true }).first().waitFor()
  await page.locator('#verse-4').scrollIntoViewIfNeeded()
  await page.evaluate(scriptureSelection(4, 2, 7, 5))
  await page.getByRole('button', { name: 'Map selected scripture' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  const card = page.locator('#passage')
  await card.getByText('Luke 2:4–7', { exact: true }).waitFor()
  await page.locator('.mk.match[aria-label="Nazareth"]').waitFor()
  assert.equal(await page.locator('.mk.match').count(), 4)
  await card.getByRole('button', { name: 'Bethlehem', exact: true }).click()
  await page.getByText('Bookmark & personal note').click()
  await page.getByRole('button', { name: 'Bookmark place' }).click()
  await page.getByLabel('Personal note for Bethlehem').fill('Read Ruth next')
  await page.locator('.back').click()
  await card.getByText('Show passage').click()
  assert.equal(await card.locator('.whole .verse-line').count(), 4)
  await card.locator('.study-more summary').click()
  await card.getByText('Matthew Henry', { exact: false }).first().waitFor()
  await card.getByText('Explore all places').click()
  await page.getByRole('button', { name: 'Places', exact: true }).click()
  await page.getByText('Saved places', { exact: false }).click()
  await page.getByRole('button', { name: '★ Bethlehem' }).click()
  await page.getByText('Bookmark & personal note').click()
  assert.equal(await page.getByLabel('Personal note for Bethlehem').inputValue(), 'Read Ruth next')
  await page.getByRole('button', { name: 'Atlas menu' }).click()
  await page.locator('#resume').click()
  await card.getByText('Read passage').click()
  await page.locator('#verse-4').waitFor()
  assert.include(page.url(), 'reference=Luke+2%3A4-7&translation=bsb#verse-4')
})

test('compare periods, load modern geography and inspect Jerusalem scenes', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas-3d/')
  await page.getByRole('button', { name: 'Map layers' }).click()
  await page.getByLabel('Top-down view').check()
  await page.getByLabel('Modern cities and boundaries').check()
  await page.locator('#modernStatus').filter({ hasText: 'dashed' }).waitFor()
  await page.locator('#compare').click()
  assert.equal(await page.locator('#spanY').textContent(), 'c. 970 BC')
  await page.locator('#secondPeriod').click()
  assert.equal(await page.locator('#spanY').textContent(), 'AD 28')
  await page.locator('#endCompare').click()
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByLabel('Find a place').fill('Jebus')
  await page.locator('.lrow').filter({ hasText: 'Jerusalem' }).click()
  await page.locator('.city summary').click()
  await page.locator('.city canvas').waitFor()
  for (let i = 0; i < 6; i++) {
    await page.getByLabel('Jerusalem period').selectOption(String(i))
    assert.isNotEmpty(await page.locator('.city .study-text p').innerText())
  }
  assert.equal(await page.locator('#spanY').textContent(), 'AD 70')
})
