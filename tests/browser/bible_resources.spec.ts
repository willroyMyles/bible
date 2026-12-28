import { test } from '@japa/runner'
import { helloaoResponse } from '../helpers/helloao.js'

test.group('Online reader resources', (group) => {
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

  test('compare, listen, read commentary and open original words on desktop and mobile', async ({
    browserContext,
    assert,
  }) => {
    const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16')
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.getByRole('tab', { name: 'Online resources', exact: true }).click()
    const pane = page.getByRole('tabpanel', { name: 'Online resources', exact: true })
    await pane.getByRole('heading', { name: 'John 3:16', exact: true }).waitFor()
    await pane.getByText('King James Version', { exact: true }).waitFor()
    assert.include((await pane.textContent())!, 'one and only')
    assert.equal(await pane.locator('audio').getAttribute('preload'), 'none')
    assert.equal(await pane.locator('audio').getAttribute('autoplay'), null)
    await pane.getByLabel('Audio reader').selectOption('hays')
    assert.include((await pane.locator('audio').getAttribute('src'))!, '/hays.mp3')
    await pane.getByLabel('Resource verse').selectOption('3')
    await pane.getByText('Footnotes', { exact: true }).click()
    await pane.getByText('Or born from above; also in verse 7.', { exact: true }).waitFor()
    await page.screenshot({ path: 'tmp/bible-resources-desktop.png', fullPage: false })
    await pane.getByLabel('Find a translation or language').fill('arabic')
    assert.lengthOf(await pane.getByLabel('Online translation').locator('option').all(), 2)
    await pane.getByLabel('Online translation').selectOption('ARBNAV')
    await pane.getByRole('alert').waitFor()
    await pane.getByLabel('Study resource').selectOption('commentary')
    await pane.getByRole('heading', { name: 'Tyndale Open Study Notes', exact: true }).waitFor()
    assert.include(
      (await pane.getByRole('link', { name: 'License', exact: true }).getAttribute('href'))!,
      '/by-sa/4.0/'
    )
    await pane.getByLabel('Resource verse').selectOption('1')
    await pane.getByText(/Nicodemus was saturated/).waitFor()
    await pane.getByLabel('Study resource').selectOption('interlinear')
    const wordsPane = page.getByRole('tabpanel', { name: 'Interlinear', exact: true })
    await wordsPane.getByLabel('Interlinear verse').selectOption('1')
    await wordsPane.getByText('Ἦν', { exact: true }).waitFor()
    const strongs = wordsPane.getByRole('button', { name: 'G1510', exact: true })
    await page.setViewportSize({ width: 320, height: 844 })
    await page.getByRole('tab', { name: 'Interlinear', exact: true }).click()
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
    )
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('tab', { name: 'Interlinear', exact: true }).click()
    await wordsPane.getByText('Ἦν', { exact: true }).waitFor()
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
    )
    await wordsPane.locator('.reader-resources__words').scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'tmp/bible-resources-mobile.png', fullPage: false })
    const url = page.url()
    await strongs.click()
    const modal = page.getByRole('dialog')
    await modal.getByRole('region', { name: 'G1510 dictionary entry', exact: true }).waitFor()
    await modal.getByRole('region', { name: 'Word in this verse' }).waitFor()
    await modal.getByRole('heading', { name: 'STEPBible word senses' }).waitFor()
    assert.equal(page.url(), url)
    await modal.getByRole('button', { name: 'Close word study' }).click()
    await modal.waitFor({ state: 'detached' })
    await wordsPane.getByText('Ἦν', { exact: true }).waitFor()
  })

  test('errors can retry; changed sources and chapters never show stale resources', async ({
    browserContext,
    assert,
  }) => {
    const page = await browserContext.visit('/bible?book=john&chapter=3')
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.route('**/bible/resources/catalog?**', (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Resources unavailable.' }),
      })
    )
    await page.getByRole('tab', { name: 'Online resources', exact: true }).click()
    const pane = page.getByRole('tabpanel', { name: 'Online resources', exact: true })
    await pane.getByRole('alert').waitFor()
    await page.unroute('**/bible/resources/catalog?**')
    await pane.getByRole('button', { name: 'Try again', exact: true }).click()
    await pane.getByRole('heading', { name: 'John 3:1', exact: true }).waitFor()
    await pane.getByLabel('Resource verse').selectOption('2')
    await pane
      .getByText(
        'No content for this verse in this source. Try the whole chapter or another source.',
        { exact: true }
      )
      .waitFor()
    await page.getByRole('button', { name: 'Next chapter: John 4', exact: true }).click()
    await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
    await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
    await page.getByRole('tab', { name: 'Online resources', exact: true }).click()
    await pane.getByRole('alert').waitFor()
    assert.equal(await pane.getByRole('heading', { name: 'John 3:1', exact: true }).count(), 0)
    assert.equal(await page.getByLabel('Translation', { exact: true }).inputValue(), 'kjv')
  })
})
