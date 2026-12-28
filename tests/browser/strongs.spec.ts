import { test } from '@japa/runner'

test('concordance searches, filters and paginates with shareable reader links', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/concordance')
  await page.getByLabel('Word or Strong’s number').fill('G25')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('link', { name: /G25.*ἀγαπάω/ }).click()
  await page.getByRole('heading', { name: 'In the Bible' }).waitFor()
  await page.getByRole('link', { name: 'Next page', exact: true }).click()
  await page.getByText('Page 2 of 5', { exact: true }).waitFor()
  await page.getByLabel('Bible book').selectOption('john')
  await page.getByRole('button', { name: 'Filter verses' }).click()
  await page.getByRole('link', { name: 'John 3:16', exact: true }).waitFor()
  await page.reload()
  assert.equal(await page.getByLabel('Bible book').inputValue(), 'john')
  await page.screenshot({ path: 'tmp/concordance-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/concordance-mobile.png', fullPage: true })
  await page.getByRole('link', { name: 'John 3:16', exact: true }).click()
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
})

test('KJV word study preserves text, opens multiple entries and restores keyboard focus', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16')
  const before = await page.locator('#verse-16 .study-verse-text').textContent()
  const wordStudy = page.getByRole('button', { name: 'Strong’s word study', exact: true })
  assert.equal(await wordStudy.getAttribute('aria-pressed'), 'false')
  await wordStudy.click()
  assert.equal(await wordStudy.getAttribute('aria-pressed'), 'true')
  await wordStudy.press('Space')
  assert.equal(await wordStudy.getAttribute('aria-pressed'), 'false')
  assert.equal(await page.locator('.strong-word').count(), 0)
  await wordStudy.press('Enter')
  assert.equal(await page.locator('#verse-16 .study-verse-text').textContent(), before)
  const loved = page
    .locator('#verse-16')
    .getByRole('button', { name: 'Study loved: G25', exact: true })
  await loved.click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('link', { name: 'Explore G25 occurrences' }).waitFor()
  await modal.getByRole('heading', { name: 'STEPBible word senses' }).waitFor()
  await modal.getByText('to love', { exact: false }).first().waitFor()
  await modal.getByText('Compare the same word in John 3:19 (KJV)').click()
  assert.equal(await modal.locator('.strong-comparison mark').textContent(), 'loved')
  await page.screenshot({ path: 'tmp/strongs-word-desktop.png' })
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  assert.isTrue(
    await page.evaluate<boolean>(
      "document.activeElement?.getAttribute('aria-label') === 'Study loved: G25'"
    )
  )
  await page
    .locator('#verse-16')
    .getByRole('button', { name: 'Study the world: G3588, G2889', exact: true })
    .click()
  await modal.getByRole('link', { name: 'Explore G3588 occurrences' }).waitFor()
  await modal.getByRole('link', { name: 'Explore G2889 occurrences' }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/strongs-word-mobile.png' })
  await modal.getByRole('button', { name: /kósmos · G2889/ }).click()
  assert.isTrue(await page.evaluate<boolean>("document.activeElement.dataset.entry === 'G2889'"))
  await modal.getByRole('button', { name: 'Close word study' }).click()
  await loved.click()
  await modal.getByRole('link', { name: 'Explore G25 occurrences' }).click()
  await page.getByRole('link', { name: 'Return to John 3:16' }).click()
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  await page.getByLabel('Translation', { exact: true }).selectOption('web')
  await page.getByLabel('Strong’s word study', { exact: true }).waitFor({ state: 'detached' })
  assert.equal(await page.getByLabel('Strong’s word study', { exact: true }).count(), 0)
})

test('STEPBible senses and additional entries are available locally on narrow screens', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/concordance?id=H1254')
  await page.getByText('to fatten', { exact: false }).first().click()
  await page
    .locator('.strong-sense[open]')
    .getByText('Part of speech: V', { exact: true })
    .waitFor()
  await page.getByRole('link', { name: 'Attribution & changes', exact: true }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/stepbible-senses-mobile.png', fullPage: true })
  await page.getByLabel('Word or Strong’s number').fill('G6000')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('link', { name: /G6000.*ἀγγέλλω/ }).click()
  await page.getByText('No matches in our KJV tagging', { exact: false }).waitFor()
  await page.getByText('to report', { exact: false }).first().waitFor()
})

test('different KJV wording opens explicit source phrases without guessed inline links', async ({
  browserContext,
}) => {
  const page = await browserContext.visit('/bible?book=genesis&chapter=4&verse=22')
  await page.getByRole('button', { name: 'Strong’s word study', exact: true }).click()
  await page.getByRole('button', { name: 'Word study (Genesis 4:22)', exact: true }).click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('region', { name: 'CrossWire source wording' }).waitFor()
  await modal.locator('.strong-source-wording button').first().click()
  await modal.locator('.strong-entry').first().waitFor()
})

test('Berean word study links Hebrew and Greek forms and keeps different wording separate', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=psalms&chapter=23&verse=1&translation=bsb')
  await page.setViewportSize({ width: 390, height: 844 })
  const before = await page.locator('#verse-1 .study-verse-text').textContent()
  await page.getByRole('button', { name: 'Word study', exact: true }).click()
  assert.equal(await page.locator('#verse-1 .study-verse-text').textContent(), before)
  await page.locator('#verse-1').getByRole('button', { name: 'Study want: H2637' }).click()
  const modal = page.getByRole('dialog')
  await modal.getByText('’eḥ·sār', { exact: true }).waitFor()
  await modal.getByText('to lack', { exact: true }).first().waitFor()
  await modal.getByText('Strong’s lists this word as a root.').waitFor()
  await page.screenshot({ path: 'tmp/word-study-psalm.png' })
  await page.setViewportSize({ width: 320, height: 740 })
  assert.isTrue(
    await page.evaluate<boolean>(
      "document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth"
    )
  )
  await page.keyboard.press('Escape')
  await page.goto('/bible?book=john&chapter=3&verse=16&translation=bsb')
  await page.locator('#verse-16').getByRole('button', { name: 'Study loved: G25' }).click()
  await modal.getByText('ēgapēsen', { exact: true }).waitFor()
  await modal.getByRole('link', { name: 'Explore G25 occurrences' }).click()
  await page.getByRole('link', { name: 'Return to John 3:16' }).click()
  await page.waitForURL(/translation=bsb/)
  await page.goto('/bible?book=genesis&chapter=1&verse=21&translation=bsb')
  assert.equal(await page.locator('#verse-21 .strong-word').count(), 0)
  await page.getByRole('button', { name: 'Word study (Genesis 1:21)' }).click()
  await modal.getByText('Choose a phrase from the Berean interlinear').waitFor()
})

test('other translations let readers choose a Berean phrase with retry and no false inline links', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3&verse=16&translation=web')
  await page.getByRole('button', { name: 'Word study', exact: true }).click()
  assert.equal(await page.locator('.strong-word').count(), 0)
  await page.route('**/concordance/verse?**', (route) => route.fulfill({ status: 503, body: '' }))
  await page.getByRole('button', { name: 'Word study (John 3:16)' }).click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('alert').waitFor()
  await page.unroute('**/concordance/verse?**')
  await modal.getByRole('button', { name: 'Try again' }).click()
  await modal.getByRole('button', { name: 'loved', exact: true }).click()
  await modal.getByText('ēgapēsen', { exact: true }).waitFor()
  await modal.getByRole('region', { name: 'G25 dictionary entry' }).waitFor()
  await page.screenshot({ path: 'tmp/word-study-web.png' })
  await modal.getByRole('button', { name: 'world', exact: true }).click()
  await modal.getByRole('region', { name: 'G2889 dictionary entry' }).waitFor()
  assert.equal(await modal.getByRole('region', { name: 'G25 dictionary entry' }).count(), 0)
  assert.include(page.url(), 'translation=web')
})

test('word study distinguishes different numbering from an empty interlinear verse', async ({
  browserContext,
}) => {
  const page = await browserContext.visit('/bible?book=romans&chapter=14&verse=26&translation=web')
  await page.getByRole('button', { name: 'Word study', exact: true }).click()
  await page.getByRole('button', { name: 'Word study (Romans 14:26)' }).click()
  await page.getByText(/numbers the passage differently/).waitFor()
  await page.keyboard.press('Escape')
  await page.goto('/bible?book=acts&chapter=8&verse=37&translation=kjv')
  await page.getByRole('button', { name: 'Word study (Acts 8:37)' }).click()
  await page.getByText(/interlinear has no words/).waitFor()
})
