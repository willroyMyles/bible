import { test } from '@japa/runner'

test('bold passage nouns open contextual details in the right pane and work with search and Strong’s', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=2')
  await page.setViewportSize({ width: 1440, height: 1000 })
  const original = await page.locator('#verse-11 .study-verse-text').textContent()
  const directory = page.locator('.bible-study-atlas')
  await directory.locator('summary').click()
  assert.isAbove(await directory.locator('li a').count(), 0)
  assert.isTrue(
    await directory.getByRole('link', { name: 'Open study atlas for this passage' }).isVisible()
  )
  await directory.locator('summary').click()
  const havilah = page
    .locator('#verse-11')
    .getByRole('button', { name: 'Explain Havilah', exact: true })
  await havilah.waitFor()
  assert.equal(
    await page.evaluate<string>(
      'getComputedStyle(document.querySelector(\'#verse-11 .study-entity-word[aria-label="Explain Havilah"]\')).fontWeight'
    ),
    '700'
  )
  await page.getByRole('button', { name: 'Expand study pane', exact: true }).waitFor()
  await havilah.focus()
  await page.keyboard.press('Enter')
  const pane = page.getByRole('tabpanel', { name: 'Explainer', exact: true })
  await pane.getByRole('heading', { name: 'Havilah (of Eden)', exact: true }).waitFor()
  assert.include(await pane.textContent(), 'Genesis 2:11')
  const language = pane.getByRole('region', { name: 'Original language' })
  await language.getByText('Hebrew · Strong’s H2341').waitFor()
  assert.equal(
    await language.locator('.reader-original__lemma bdi[lang=he]').innerText(),
    'חֲוִילָה'
  )
  assert.include(await language.innerText(), 'Chăvîylâh')
  assert.include(await language.innerText(), 'circle')
  await language.getByRole('button', { name: 'Open word study' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('link', { name: 'Explore H2341 occurrences' }).waitFor()
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert.include(page.url(), 'book=genesis&chapter=2')
  assert.equal(await page.locator('#verse-11 .study-verse-text').textContent(), original)
  await page.getByLabel('Search chapter', { exact: true }).fill('Eden')
  const eden = page.locator('#verse-8').getByRole('button', { name: 'Explain Eden', exact: true })
  assert.equal(await eden.locator('mark').count(), 1)
  await eden.click()
  await pane.getByRole('heading', { name: 'Eden', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Clear chapter search', exact: true }).click()
  await page.getByRole('button', { name: 'Strong’s word study', exact: true }).click()
  await page
    .locator('#verse-11')
    .getByRole('button', { name: /Study Havilah/ })
    .click()
  await page.getByRole('button', { name: 'Explore background for Havilah' }).click()
  await pane.getByRole('heading', { name: 'Havilah (of Eden)', exact: true }).waitFor()
  assert.equal(await page.locator('.study-verse-text button button').count(), 0)
  assert.isAbove(await page.locator('.strong-word').count(), 0)
  await page.screenshot({ path: 'tmp/reader-entities-desktop.png', fullPage: false })
  await page.setViewportSize({ width: 390, height: 844 })
  await page
    .locator('.study-mobile-tabs')
    .getByRole('button', { name: 'Bible', exact: true })
    .click()
  await page
    .locator('#verse-8')
    .getByRole('button', { name: /Study Eden/ })
    .click()
  await page.getByRole('button', { name: 'Explore background for Eden' }).click()
  await pane.getByRole('heading', { name: 'Eden', exact: true }).waitFor()
  await language.getByText('Hebrew · Strong’s H5731').waitFor()
  assert.include(await language.innerText(), 'pleasure')
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.locator('#study-tool-panel-explainer:focus').waitFor()
  const bounds = await language.boundingBox()
  assert.isAtLeast(bounds!.y, 110)
  assert.isBelow(bounds!.y, 400)
  assert.isBelow(bounds!.y + bounds!.height, 844)
  await page.screenshot({
    path: 'tmp/reader-entities-mobile.png',
    fullPage: false,
    animations: 'disabled',
  })
})

test('continuous chapters receive their own inline study entries', async ({ browserContext }) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=1')
  await page.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await page.getByLabel('Continue reading into the next chapter').check()
  await page.getByRole('button', { name: 'Close reading settings', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Continue to Genesis 2', exact: true }).click()
  await page
    .locator('.study-continued')
    .getByRole('button', { name: 'Explain Havilah', exact: true })
    .click()
  await page
    .getByRole('tabpanel', { name: 'Explainer', exact: true })
    .getByRole('heading', { name: 'Havilah (of Eden)', exact: true })
    .waitFor()
})

test('Explainer shows both KJV matches but only the selected Greek form in BSB', async ({
  browserContext,
  assert,
}) => {
  for (const translation of ['kjv', 'bsb']) {
    const page = await browserContext.visit('/bible?book=john&chapter=1&translation=' + translation)
    await page.setViewportSize({ width: 1440, height: 950 })
    const god = page.locator('#verse-1').getByRole('button', { name: 'Explain God', exact: true })
    await god.first().click()
    const language = page.getByRole('region', { name: 'Original language' })
    await language.getByText('Greek · Strong’s G2316').waitFor()
    assert.equal(
      await language.locator('.reader-original__lemma bdi[lang=grc]').innerText(),
      'θεός'
    )
    assert.notInclude(await language.innerText(), 'G3588')
    const forms = language.locator('.reader-original__forms bdi')
    await forms.first().waitFor()
    if (translation === 'kjv') {
      assert.deepEqual(await forms.allTextContents(), ['Θεόν', 'Θεὸς'])
    } else {
      assert.deepEqual(await forms.allTextContents(), ['Θεόν'])
      await god.last().click()
      await language.getByText('Θεὸς', { exact: true }).waitFor()
      assert.deepEqual(await forms.allTextContents(), ['Θεὸς'])
      assert.equal(await god.first().getAttribute('aria-pressed'), 'false')
    }
  }
})

test('Explainer labels Berean comparisons in translations without inline tags', async ({
  browserContext,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&translation=web')
  await page.locator('#verse-16').getByRole('button', { name: 'Explain God', exact: true }).click()
  const language = page.getByRole('region', { name: 'Original language' })
  await language.getByText('Berean translation match for “God”').waitFor()
  await language.getByText('Greek · Strong’s G2316').waitFor()
  await language.getByRole('button', { name: 'Open word study' }).click()
  await page
    .getByRole('dialog')
    .getByText(/This match comes from the Berean translation/)
    .waitFor()
})
