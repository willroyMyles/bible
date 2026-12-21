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

test('3D atlas opens Abraham’s route and follows the other journeys by figure', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas-3d/?figure=abraham')
  await page.locator('.pg h3').filter({ hasText: 'Abraham' }).waitFor()
  assert.equal(await page.locator('button.stop').count(), 8)
  await page.waitForFunction(`() => {
    const pins = Array.from(document.querySelectorAll('.mk.jn i'), el => el.getBoundingClientRect())
    return pins.length === 8 && pins.every((a, i) => pins.slice(i + 1).every(b =>
      a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom))
  }`)
  await page.locator('button.stop').last().click()
  await page.locator('.stop-story .study-text').waitFor()
  assert.include(await page.locator('.follow').innerText(), 'Mount Moriah')
  assert.include(await page.locator('.stop-story').innerText(), 'Genesis 22:2')
  await page.locator('.back').click()
  await page.getByLabel('Find a person or journey').fill('Jacob')
  assert.equal(await page.locator('.lrow').count(), 2)
  await page.locator('.lrow').filter({ hasText: 'returns to Canaan' }).click()
  assert.include(page.url(), 'figure=jacob&journey=1')
  await page.locator('button.stop').filter({ hasText: 'Peniel' }).click()
  await page.locator('.stop-story .study-text').waitFor()
  assert.include(await page.locator('.stop-story').innerText(), 'Genesis 32:30')
  await page.goto('/atlas-3d/?figure=paul&journey=2')
  await page.locator('.pg h3').filter({ hasText: 'third missionary journey' }).waitFor()
  assert.equal(await page.locator('button.stop').count(), 9)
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
  await page.getByText('Study saved in this browser', { exact: true }).first().waitFor()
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
  assert.equal(await page.getByRole('button', { name: 'Modern map' }).count(), 0)
  assert.equal(await page.locator('#world').count(), 0)
  assert.isFalse(await page.getByLabel('Top-down view').isChecked())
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

test('3D atlas shares the app theme and keeps larger labels clear on phones', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas')
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await page.goto('/atlas-3d/')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Map layers' }).click()
  await page.getByLabel('Larger map labels').check()
  await page.keyboard.press('Escape')
  const selector = '.mk[aria-label="Jerusalem"] b'
  const name = page.locator(selector)
  await name.waitFor()
  const labelStyle = (property: string) =>
    page.evaluate<string>(`getComputedStyle(document.querySelector('${selector}')).${property}`)
  assert.equal(await labelStyle('fontSize'), '24px')
  assert.equal(await labelStyle('backgroundColor'), 'rgb(35, 35, 33)')
  const bethlehem = await page.locator('.mk[aria-label="Bethlehem"] b').boundingBox()
  const jerusalem = await name.boundingBox()
  assert.isAtLeast(bethlehem!.x, 0)
  assert.isAtMost(bethlehem!.x + bethlehem!.width, jerusalem!.x)
  assert.isAtMost(jerusalem!.x + jerusalem!.width, 390)
  await page.getByRole('button', { name: 'Switch to light theme' }).press('Enter')
  assert.equal(await labelStyle('backgroundColor'), 'rgb(255, 252, 245)')
  assert.equal(
    await page.evaluate<string>("getComputedStyle(document.querySelector('#gl')).filter"),
    'none'
  )
  await page.reload()
  await page.getByRole('button', { name: 'Switch to dark theme' }).waitFor()
  await page.getByRole('button', { name: 'Map layers' }).click()
  assert.isTrue(await page.getByLabel('Larger map labels').isChecked())
  await page.goto('/atlas')
  await page.getByRole('button', { name: 'Switch to dark theme' }).waitFor()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
})

test('terrain scenery can be hidden and restored with reduced motion', async ({
  browserContext,
  assert,
}) => {
  // Keep the last WebGL frame readable even when the atlas stops animating.
  await browserContext.addInitScript(`
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      if (this.id === 'gl') options = { ...options, preserveDrawingBuffer: true }
      return getContext.call(this, type, options)
    }
  `)
  const page = await browserContext.visit('/atlas-3d/')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1000, height: 800 })
  await page.getByRole('button', { name: 'Map layers' }).click()
  const scenery = page.getByLabel('Trees, wildlife and waves')
  assert.isTrue(await scenery.isChecked())
  // Look for green foliage and russet saddle blankets on the terrain itself,
  // independent of labels, marker density and the layer panel above the map.
  const expectScenery = (visible: boolean) =>
    page.waitForFunction(`() => {
      const canvas = document.querySelector('#gl')
      const gl = canvas.getContext('webgl2')
      const pixels = new Uint8Array(canvas.width * canvas.height * 4)
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let leaves = 0, blankets = 0
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2]
        if (g > r + 22 && g > b + 9) leaves++
        if (r > g + 50 && b < 50) blankets++
      }
      return (leaves > 1000) === ${visible} && (blankets > 50) === ${visible}
    }`)
  await expectScenery(true)
  await scenery.uncheck()
  await expectScenery(false)
  await scenery.check()
  await expectScenery(true)
})

test('3D atlas offers a passage-aware link when WebGL 2 is unavailable', async ({
  browserContext,
  assert,
}) => {
  await browserContext.addInitScript(`
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  `)
  const page = await browserContext.visit('/atlas-3d/?ref=Luke%202%3A4-7')
  const alert = page.getByRole('alert')
  assert.include(await alert.innerText(), 'WebGL 2')
  assert.equal(
    await alert.getByRole('link').getAttribute('href'),
    '/atlas?view=map&passage=Luke+2%3A4-7'
  )
})
