import { test } from '@japa/runner'

test('deleting a sermon requires a full hold or an explicit keyboard confirmation', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/study-notes?tab=sermons')
  const add = page.getByRole('button', { name: 'New sermon note', exact: true })
  const remove = page.getByRole('button', { name: 'Hold to delete sermon note' })
  await add.click()
  await remove.click({ delay: 350 })
  assert.isTrue(await remove.isVisible())
  assert.equal(await remove.getAttribute('data-holding'), 'false')
  await remove.hover()
  await page.mouse.down()
  await page.mouse.move(1, 1)
  assert.equal(await remove.getAttribute('data-holding'), 'false')
  await page.mouse.up()
  await remove.click({ delay: 2100 })
  await remove.waitFor({ state: 'hidden' })
  await add.click()
  await remove.waitFor()
  page.once('dialog', (dialog) => dialog.dismiss())
  await remove.press('Enter')
  assert.isTrue(await remove.isVisible())
  page.once('dialog', (dialog) => dialog.accept())
  await remove.press('Space')
  await remove.waitFor({ state: 'hidden' })
}).timeout(15000)

test('reading controls keep native input behavior and respect reduced motion', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  const slider = page.getByRole('slider', { name: 'Font size', exact: true })
  const before = Number(await slider.inputValue())
  await slider.press('ArrowRight')
  assert.equal(Number(await slider.inputValue()), before + 1)
  await slider.scrollIntoViewIfNeeded()
  const box = (await slider.boundingBox())!
  await page.mouse.move(box.x + 10, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 15, box.y + box.height / 2, { steps: 4 })
  const tilt = () =>
    page.evaluate<string>("document.querySelector('.reading-slider output').style.rotate")
  assert.notEqual(await tilt(), '')
  assert.isAbove(Number(await slider.inputValue()), before + 1)
  await page.mouse.up()
  assert.equal(await tilt(), '')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const toggle = page.getByRole('checkbox', { name: 'Continue reading into the next chapter' })
  const initial = await toggle.isChecked()
  await toggle.press('Space')
  assert.equal(await toggle.isChecked(), !initial)
  assert.equal(
    await page.evaluate<string>(
      "getComputedStyle(document.querySelector('.study-settings .study-check input'), '::before').transitionDuration"
    ),
    '0s'
  )
  assert.equal(
    await page.evaluate<string>(
      "getComputedStyle(document.querySelector('.study-settings .study-check input:checked'), '::before').transitionDelay"
    ),
    '0s'
  )
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Bookmarks and reading queue' }).click()
  await page.getByRole('button', { name: 'Add bookmark', exact: true }).click()
  await page.locator('.bookmark-heart[data-filled="true"]').waitFor()
  await page.getByRole('button', { name: 'Reading queue', exact: true }).click()
  assert.equal(
    await page.evaluate<string>(
      "getComputedStyle(document.querySelector('.reading-switch'), '::before').transitionDuration"
    ),
    '0s'
  )
}).timeout(15000)
