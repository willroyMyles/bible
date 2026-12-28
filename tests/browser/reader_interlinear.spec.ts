import { test } from '@japa/runner'
import { helloaoResponse } from '../helpers/helloao.js'
import { scriptureSelection } from '../helpers/scripture_selection.js'

test.group('Reader interlinear', (group) => {
  group.each.setup(() => {
    const original = globalThis.fetch
    globalThis.fetch = async (input, options) =>
      String(input).startsWith('https://bible.helloao.org/')
        ? helloaoResponse(String(input))
        : original(input, options)
    return () => {
      globalThis.fetch = original
    }
  })

  test('direct tab and selected scripture follow the verse in any translation', async ({
    browserContext,
    assert,
  }) => {
    const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16&translation=web')
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.getByRole('tab', { name: 'Interlinear', exact: true }).click()
    const pane = page.getByRole('tabpanel', { name: 'Interlinear', exact: true })
    await pane.getByRole('heading', { name: 'John 3:16', exact: true }).waitFor()
    await pane.getByText('World English Bible', { exact: true }).waitFor()
    const words = pane.getByRole('list', { name: 'Original words for John 3:16' })
    assert.equal(await words.getAttribute('dir'), 'ltr')
    await words.getByText('ēgapēsen', { exact: true }).waitFor()
    const url = page.url()
    const strongs = words.getByRole('button', { name: 'G0025', exact: true })
    await page.route('**/concordance/lookup?**', (route) =>
      route.fulfill({ status: 503, body: '' })
    )
    await strongs.click()
    const modal = page.getByRole('dialog')
    await modal.getByRole('alert').waitFor()
    await page.unroute('**/concordance/lookup?**')
    await modal.getByRole('button', { name: 'Retry word lookup' }).click()
    await modal.getByRole('region', { name: 'G25 dictionary entry', exact: true }).waitFor()
    await modal.getByText('John 3:16 · Berean interlinear', { exact: true }).waitFor()
    assert.equal(page.url(), url)
    await page.screenshot({ path: 'tmp/interlinear-word-popup-desktop.png', fullPage: false })
    await page.keyboard.press('Escape')
    await modal.waitFor({ state: 'detached' })
    assert.isTrue(await page.evaluate<boolean>("document.activeElement?.textContent === 'G0025'"))
    assert.equal(await pane.getByLabel('Interlinear verse').inputValue(), '16')
    await page.getByRole('button', { name: 'Interlinear for John 3:1', exact: true }).click()
    await pane.getByRole('heading', { name: 'John 3:1', exact: true }).waitFor()
    assert.equal(await pane.getByLabel('Interlinear verse').inputValue(), '1')
    await pane.getByText('Ἦν', { exact: true }).waitFor()
    await pane.getByLabel('Interlinear verse').selectOption('all')
    assert.equal(await pane.locator('.reader-resources__verse').count(), 3)
    await page.getByRole('tab', { name: 'Sermon notes', exact: true }).click()
    await page.getByText('Saved in this browser', { exact: true }).first().waitFor()
    await page.locator('#verse-16').scrollIntoViewIfNeeded()
    await page.evaluate(scriptureSelection(16, 0, 16, 20))
    await page
      .getByRole('button', { name: 'Interlinear for selected scripture', exact: true })
      .click()
    await pane.getByRole('heading', { name: 'John 3:16', exact: true }).waitFor()
    assert.equal(await pane.getByLabel('Interlinear verse').inputValue(), '16')
    await page.screenshot({ path: 'tmp/interlinear-desktop.png', fullPage: false })
  })

  test('Hebrew word cards flow left to right on mobile with source attribution', async ({
    browserContext,
    assert,
  }) => {
    const page = await browserContext.visit('/bible?book=genesis&chapter=1')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: 'Expand study pane' }).click()
    await page.getByRole('tab', { name: 'Interlinear', exact: true }).click()
    const pane = page.getByRole('tabpanel', { name: 'Interlinear', exact: true })
    const words = pane.getByRole('list', { name: 'Original words for Genesis 1:1' })
    await words.waitFor()
    assert.equal(await words.getAttribute('dir'), 'ltr')
    assert.equal(await words.locator('.reader-resources__word').first().getAttribute('lang'), 'he')
    await words.getByText('בְּרֵאשִׁ֖ית', { exact: true }).waitFor()
    await words.getByText('Not separately translated', { exact: true }).waitFor()
    const url = page.url()
    const strongs = words.getByRole('button', { name: 'H0430', exact: true })
    await strongs.click()
    const modal = page.getByRole('dialog')
    await modal.getByRole('region', { name: 'H430 dictionary entry', exact: true }).waitFor()
    assert.equal(page.url(), url)
    await page.screenshot({ path: 'tmp/interlinear-word-popup-mobile.png', fullPage: false })
    await modal.getByRole('button', { name: 'Close word study' }).click()
    await modal.waitFor({ state: 'detached' })
    assert.isTrue(await page.evaluate<boolean>("document.activeElement?.textContent === 'H0430'"))
    assert.include(
      (await pane.getByRole('link', { name: 'Chapter source', exact: true }).getAttribute('href'))!,
      '/bsb-interlinear/GEN/1.json'
    )
    await words.scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'tmp/interlinear-mobile.png', fullPage: false })
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 })
      assert.isTrue(
        await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
      )
    }
    await pane.getByLabel('Interlinear verse').selectOption('2')
    await pane.getByRole('heading', { name: 'Genesis 1:2', exact: true }).waitFor()
  })

  test('retry, missing verses and chapter changes do not retain stale words', async ({
    browserContext,
    assert,
  }) => {
    const page = await browserContext.visit('/bible?book=john&chapter=3')
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.route('**/bible/resources/chapter?**', (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Interlinear temporarily unavailable.' }),
      })
    )
    await page.getByRole('tab', { name: 'Interlinear', exact: true }).click()
    const pane = page.getByRole('tabpanel', { name: 'Interlinear', exact: true })
    await pane.getByRole('alert').waitFor()
    await page.unroute('**/bible/resources/chapter?**')
    await pane.getByRole('button', { name: 'Try again', exact: true }).click()
    await pane.getByText('Ἦν', { exact: true }).waitFor()
    await pane.getByLabel('Interlinear verse').selectOption('2')
    await pane
      .getByText(
        'No content for this verse in this source. Try the whole chapter or another source.',
        { exact: true }
      )
      .waitFor()
    assert.equal(await pane.locator('.reader-resources__words').count(), 0)
    await page.getByRole('button', { name: 'Next chapter: John 4', exact: true }).click()
    await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
    await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
    await page.getByRole('tab', { name: 'Interlinear', exact: true }).click()
    await pane.getByRole('alert').waitFor()
    assert.equal(await pane.locator('.reader-resources__words').count(), 0)
  })
})
