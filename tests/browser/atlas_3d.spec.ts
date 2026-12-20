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
  await page.getByRole('button', { name: '3D terrain' }).click()
  assert.isFalse(await page.locator('#world').isVisible())
  assert.isFalse(await page.locator('#tileCredit').isVisible())
  await page.getByLabel('Top-down view').check()
  await page.getByLabel('Modern cities and boundaries').check()
  await page.locator('#modernStatus').filter({ hasText: 'dashed' }).waitFor()
  await page.getByRole('button', { name: 'Modern map' }).click()
  await page.locator('#world').waitFor()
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

test('modern atlas keeps Jerusalem on the right tile through zoom, tile failure and retry', async ({
  browserContext,
  assert,
}) => {
  // Simulate a device without 3D support and a temporary tile outage.
  await browserContext.addInitScript(`
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  `)
  let offline = true
  const tiles = new Set<string>()
  await browserContext.route('https://tile.openstreetmap.org/**', (route) => {
    if (offline) return route.abort()
    tiles.add(new URL(route.request().url()).pathname)
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>',
    })
  })
  const page = await browserContext.visit('/atlas-3d/')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: 'Map layers' }).click()
  const streets = page.getByLabel('Show streets and modern labels')
  assert.isFalse(await streets.isChecked())
  assert.isFalse(await page.locator('#tileCredit').isVisible())
  await streets.check()
  await page.keyboard.press('Escape')
  await page.locator('#tileCredit').waitFor()
  await page.locator('#tileError').waitFor()
  const pin = page.locator('.mk[aria-label="Jerusalem"] i')
  await pin.waitFor()
  offline = false
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await page.locator('#tileError').waitFor({ state: 'hidden' })
  // At this viewport the initial map is z8, centered at 35.3 E, 31.75 N.
  // Jerusalem (35.2137 E, 31.7683 N) lies slightly northwest of the center.
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((entry) => entry.name.endsWith('/8/153/104.png'))
  )
  assert.isTrue(tiles.has('/8/153/104.png'))
  const before = (await pin.boundingBox())!
  assert.closeTo(before.x + before.width / 2, 621.1, 1)
  assert.closeTo(before.y + before.height / 2, 395.3, 1)
  await page.getByRole('button', { name: 'Closer' }).click()
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((entry) => entry.name.endsWith('/9/306/208.png'))
  )
  const after = (await pin.boundingBox())!
  assert.closeTo(after.x + after.width / 2, 605.7, 1)
  assert.closeTo(after.y + after.height / 2, 391.4, 1)
  await pin.click()
  await page.locator('#sheetBody').getByText('Bookmark & personal note').waitFor()
})

test('passage pins stay north-up on the simple map without requesting street tiles', async ({
  browserContext,
  assert,
}) => {
  let requests = 0
  await browserContext.route('https://tile.openstreetmap.org/**', (route) => {
    requests++
    return route.abort()
  })
  const page = await browserContext.visit('/atlas-3d/?ref=Luke%202%3A4-7')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.mk.match[aria-label="Nazareth"]').waitFor()
  for (const width of [1360, 390]) {
    await page.setViewportSize({ width, height: 844 })
    // Nazareth and Bethlehem are nearly on the same meridian. Their horizontal
    // separation is about 8% of the vertical separation on Web Mercator.
    await page.waitForFunction(`() => {
      const pin = name => document.querySelector('.mk.match[aria-label="' + name + '"] i').getBoundingClientRect()
      const a = pin('Nazareth'), b = pin('Bethlehem')
      const map = document.querySelector('#world')
      const ctx = map.getContext('2d')
      const w = map.width / innerWidth
      const sea = ctx.getImageData(5, 5, 1, 1).data
      const land = ctx.getImageData(a.x * w, a.y * w, 1, 1).data
      return b.y - a.y > 200 && Math.abs((a.x - b.x)/(b.y - a.y) - 0.081) < 0.003 &&
        sea[2] > sea[0] && land[0] > land[2]
    }`)
  }
  assert.equal(requests, 0)
})
