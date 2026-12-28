import { test } from '@japa/runner'

test('family tree supports both views, identity search, descendants, keyboard selection and mobile', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/family-tree')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('heading', { name: 'Family tree', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Select Cain', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('heading', { name: 'Cain', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Explore descendants', exact: true }).click()
  await page.getByRole('heading', { name: 'Cain’s family', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Reset tree', exact: true }).click()
  await page.screenshot({ path: 'tmp/family-tree-desktop.png', fullPage: true })
  await page.getByRole('searchbox', { name: 'Find a person' }).fill('Enoch')
  assert.equal(await page.locator('.family-results li').count(), 2)
  await page.getByRole('searchbox', { name: 'Find a person' }).fill('Jabal')
  await page.locator('.family-results button').click()
  await page.getByRole('heading', { name: 'Jabal’s family', exact: true }).waitFor()
  await page.getByRole('heading', { name: 'Jabal', exact: true }).waitFor()
  await page.getByText('No children listed in this source.', { exact: true }).waitFor()
  await page.getByRole('searchbox', { name: 'Find a person' }).fill('no-such-person')
  await page.getByText('No names found.', { exact: false }).waitFor()
  const results = page.getByRole('region', { name: 'Search results' })
  assert.include(await results.innerText(), 'This tree covers only some people in the Bible')
  assert.equal(
    await results.getByRole('link', { name: /study atlas/ }).getAttribute('href'),
    '/atlas?search=no-such-person'
  )
  await page.getByRole('button', { name: 'Reset tree', exact: true }).click()
  await page.getByRole('button', { name: 'Abram/Abraham', exact: true }).click()
  await page.getByRole('link', { name: 'Graphical view', exact: true }).click()
  await page.getByRole('heading', { name: 'Abram/Abraham’s family', exact: true }).waitFor()
  await page.getByRole('group', { name: 'Radial descendants graph' }).waitFor()
  assert.notInclude(await page.locator('.family-detail-text').innerText(), '<br>')
  const zoomLevel = await page.getByLabel('Zoom level').innerText()
  assert.isBelow(Number(zoomLevel.replace('%', '')), 100)
  await page.getByRole('button', { name: 'Fit diagram', exact: true }).click()
  await page.screenshot({ path: 'tmp/family-graph-desktop.png', fullPage: true })
  await page.getByLabel('Generations to show').selectOption('2')
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.getByRole('button', { name: 'Zoom out', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Fit diagram', exact: true }).click()
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/family-graph-mobile.png', fullPage: true })
  await page.getByRole('link', { name: 'Fan-out tree', exact: true }).click()
  await page.getByRole('button', { name: 'Reset tree', exact: true }).click()
  await page.screenshot({ path: 'tmp/family-tree-mobile.png', fullPage: true })
  await page.getByRole('button', { name: /Switch to dark/ }).click()
  await page.screenshot({ path: 'tmp/family-tree-dark.png', fullPage: true })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
})

test('all generations render in both views and the canvas supports drag, anchored zoom, touch and keyboard', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/family-tree')
  await page.setViewportSize({ width: 1440, height: 1000 })
  const viewport = page.getByRole('region', { name: 'Interactive family diagram' })
  const camera = page.locator('.family-camera')
  const transform = () => camera.getAttribute('transform')
  await page.getByLabel('Generations to show').selectOption('75')
  assert.equal(await page.locator('.family-node').count(), 1005)
  await page.getByLabel('Generations to show').selectOption('all')
  assert.equal(await page.locator('.family-node').count(), 1005)
  assert.equal(
    await page.evaluate<string>(
      "getComputedStyle(document.querySelector('.family-viewport')).overflow"
    ),
    'hidden'
  )
  await page.getByRole('link', { name: 'Graphical view', exact: true }).click()
  assert.equal(await page.locator('.family-node').count(), 1005)
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.getByRole('button', { name: 'Fit diagram', exact: true }).click()
  await page.screenshot({ path: 'tmp/family-tree-all-generations.png', fullPage: true })
  await page.getByRole('link', { name: 'Fan-out tree', exact: true }).click()
  await page.getByRole('button', { name: 'Reset tree', exact: true }).click()
  const original = await transform()
  const cain = page.getByRole('button', { name: 'Select Cain', exact: true })
  await cain.scrollIntoViewIfNeeded()
  const node = (await cain.boundingBox())!
  await page.mouse.move(node.x + node.width / 2, node.y + node.height / 2)
  await page.mouse.down()
  await page.mouse.move(node.x + node.width / 2 + 100, node.y + node.height / 2 + 40, { steps: 6 })
  await page.mouse.up()
  assert.notEqual(await transform(), original)
  await page.getByRole('heading', { name: 'Adam', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Reset tree', exact: true }).click()
  assert.equal(await transform(), original)
  await cain.click()
  await page.getByRole('heading', { name: 'Cain', exact: true }).waitFor()
  await viewport.scrollIntoViewIfNeeded()
  const box = (await viewport.boundingBox())!
  const anchor = { x: box.width / 2, y: box.height / 2 }
  const matrix = () =>
    page.evaluate<{ scale: number; x: number; y: number }>(`(() => {
    const m = document.querySelector('.family-camera').getCTM();
    return { scale: m.a, x: m.e, y: m.f };
  })()`)
  const before = await matrix()
  await page.mouse.move(box.x + anchor.x, box.y + anchor.y)
  await page.mouse.wheel(0, -60)
  await page.waitForFunction(
    `document.querySelector('.family-camera').getCTM().a > ${before.scale}`
  )
  const after = await matrix()
  assert.closeTo((anchor.x - before.x) / before.scale, (anchor.x - after.x) / after.scale, 1)
  assert.closeTo((anchor.y - before.y) / before.scale, (anchor.y - after.y) / after.scale, 1)
  await viewport.focus()
  const beforeKeyboard = await transform()
  await page.keyboard.press('ArrowRight')
  assert.notEqual(await transform(), beforeKeyboard)
  await page.keyboard.press('0')
  assert.equal(await transform(), original)

  // Exercise real touch pointer streams, including capture transfer from a node to the viewport.
  const touch = await page.context().newCDPSession(page)
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  const currentNode = (await cain.boundingBox())!
  const x = currentNode.x + currentNode.width / 2
  const y = currentNode.y + currentNode.height / 2
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 1 }],
  })
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: x + 70, y: y + 30, id: 1 }],
  })
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: x + 100, y: y + 40, id: 1 }],
  })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const touched = await matrix()
  assert.closeTo(touched.x - before.x, 100, 1)
  assert.closeTo(touched.y - before.y, 40, 1)
  const cx = box.x + anchor.x
  const cy = box.y + anchor.y
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: cx - 40, y: cy, id: 1 },
      { x: cx + 40, y: cy, id: 2 },
    ],
  })
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: cx - 80, y: cy, id: 1 },
      { x: cx + 80, y: cy, id: 2 },
    ],
  })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const pinched = await matrix()
  assert.isAbove(pinched.scale, touched.scale * 1.5)
  await touch.detach()
  await page.getByRole('button', { name: 'Fit diagram', exact: true }).click()
  assert.equal(await transform(), original)
  assert.isTrue(
    await page.evaluate<boolean>(`(() => {
    const element = document.querySelector('.family-viewport');
    return element.scrollWidth === element.clientWidth && element.scrollHeight === element.clientHeight;
  })()`)
  )
})

test('family timeline keeps the selected branch, controls, and accessible heading', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/family-tree')
  await page.setViewportSize({ width: 1440, height: 900 })
  page.setDefaultTimeout(6000)
  const heading = page.getByRole('heading', { name: 'Family tree', exact: true })
  await heading.waitFor()
  const compactTitle = await heading.boundingBox()
  assert.equal(compactTitle?.height, 1)
  await page.getByRole('button', { name: 'Collapse navigation' }).click()
  const fullTitle = await heading.boundingBox()
  assert.isAbove(fullTitle!.height, 1)
  await page.getByRole('button', { name: 'Select Kenan', exact: true }).click()
  await page.locator('.family-details').getByText('קֵינָן').waitFor()
  await page.getByRole('link', { name: 'Strong’s H7018' }).waitFor()
  assert.deepEqual(await page.locator('.family-details dd').allTextContents(), [
    '3,599',
    '2,689',
    '910',
  ])
  const generations = page.getByLabel('Generations to show')
  await generations.selectOption('5')
  await page.getByRole('link', { name: 'Chronological timeline' }).click()
  await page.getByRole('region', { name: 'Bible timeline' }).waitFor()
  assert.include(page.url(), '/family-tree?view=timeline')
  await page.getByRole('searchbox', { name: 'Search timeline' }).fill('4004')
  await page.getByText('Creation', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'Graphical view' }).click()
  await page.getByRole('heading', { name: 'Kenan', exact: true }).waitFor()
  assert.equal(await generations.inputValue(), '5')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(`document.querySelector('.family-canvas').addEventListener('transitionrun', event => {
    if (event.propertyName === 'opacity' && event.target.matches('.family-node')) {
      event.currentTarget.dataset[event.target.hasAttribute('data-exiting') ? 'exit' : 'enter'] = 'true'
    }
  })`)
  await generations.selectOption('3')
  await page.locator('.family-canvas[data-exit]').waitFor()
  await page.locator('.family-node[data-exiting]').first().waitFor({ state: 'detached' })
  await generations.selectOption('4')
  await page.locator('.family-canvas[data-enter]').waitFor()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await generations.selectOption('1')
  assert.equal(await page.locator('.family-node').count(), 1)
})
