import { test } from '@japa/runner'

test('explore years, preview a passage, and locate people across eras', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/timeline')
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Adam').click()
  const detail = page.getByRole('dialog', { name: 'Adam' })
  await detail.getByRole('link', { name: 'Genesis 5:1-5' }).click()
  await page.getByText(/And all the days that Adam lived/).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('dialog.reference-modal').waitFor({ state: 'detached' })
  await page.keyboard.press('Escape')
  await button('Zoom in').click()
  assert.notEqual(await page.locator('.ct-chart output').innerText(), '4,004 BC – 2,300 BC')
  await button('Later years').click()
  await button('Reset timeline').click()
  await button('The Flood').click()
  await button('Close').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await button('Christ & Church').click()
  await button('List').click()
  await page.getByText('Council of Nicaea', { exact: true }).waitFor()
  await page.getByRole('searchbox', { name: 'Search timeline' }).fill('Methuselah')
  await page.locator('.ct-list button').click()
  await button('Focus on timeline').click()
  await button('Methuselah').waitFor()
  await page.locator('canvas.ct-scene').waitFor()
  await button('List').click()
  await button('Timeline').click()
  await page.locator('canvas.ct-scene').waitFor()
  assert.deepEqual(errors, [])
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
})

test('drag and keyboard pan the chart, with a readable fallback when WebGL is unavailable', async ({
  browserContext,
  assert,
}) => {
  await browserContext.addInitScript(`
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args)
    }
  `)
  const page = await browserContext.visit('/timeline')
  const chart = page.getByRole('region', { name: 'Interactive chronology' })
  const adam = chart.getByRole('button', { name: 'Adam' })
  await adam.waitFor()
  const range = chart.locator('output')
  const first = await range.innerText()
  const { x, y, width } = (await adam.boundingBox())!
  assert.notEqual(
    await page.evaluate<string>(
      "getComputedStyle(document.querySelector('.ct-bar')).backgroundColor"
    ),
    'rgba(0, 0, 0, 0)'
  )
  await page.mouse.move(x + width / 2, y + 15)
  await page.mouse.down()
  await page.mouse.move(x + 20, y + 15, { steps: 6 })
  await page.mouse.up()
  assert.isTrue(await page.evaluate<boolean>('!window.getSelection().toString()'))
  assert.notEqual(await range.innerText(), first)
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await chart.getByRole('group').focus()
  await page.keyboard.press('ArrowLeft')
  assert.equal(await range.innerText(), first)
})

test('horizontal trackpad gestures pan time and follow eras without taking over vertical scroll', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/timeline')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Adam', exact: true }).waitFor()
  const rows = page.locator('.ct-scroll')
  const dates = page.locator('.ct-chart output')
  const selected = (name: string) =>
    page.getByRole('button', { name, pressed: true, exact: true }).waitFor()
  const { x, y, width } = (await rows.boundingBox())!
  await page.mouse.move(x + width / 2, y + 100)
  await selected('Beginnings')
  const initial = await dates.innerText()
  await page.mouse.wheel(width * 0.68, 2)
  await selected('Patriarchs')
  const panned = await dates.innerText()
  assert.notEqual(panned, initial)
  assert.equal(await page.evaluate<number>("document.querySelector('.ct-scroll').scrollTop"), 0)
  await page.mouse.wheel(2, 100)
  await page.waitForFunction("document.querySelector('.ct-scroll').scrollTop > 0")
  assert.equal(await dates.innerText(), panned)
  await page.mouse.wheel(-width, 0)
  await selected('Beginnings')
  assert.equal(await dates.innerText(), initial)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await selected('Beginnings')
  await page.getByRole('button', { name: 'Kings & Prophets' }).click()
  await selected('Kings & Prophets')
  await page.mouse.move(x + width / 2, y + 100)
  await page.mouse.wheel(width * 0.8, 0)
  await selected('Exile & Return')
})

test('lifespans and reigns keep the active atlas passage and other chronology models', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/atlas?passage=Acts%2016&scope=passage')
  await page.getByRole('link', { name: 'Bible history' }).click()
  await page.getByRole('link', { name: 'Lifespans & reigns' }).click()
  await page.getByRole('region', { name: 'Bible timeline' }).waitFor()
  const route = new URL(page.url())
  assert.equal(route.pathname, '/atlas')
  assert.equal(route.searchParams.get('view'), 'lifespans')
  assert.equal(route.searchParams.get('scope'), 'passage')
  await page.getByRole('link', { name: 'Return to Acts 16' }).waitFor()
  await page.getByRole('link', { name: 'Events', exact: true }).click()
  await page.getByLabel('Chronology model').waitFor()
})
