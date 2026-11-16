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
  await page.getByLabel('Strong’s word study', { exact: true }).check()
  assert.equal(await page.locator('#verse-16 .study-verse-text').textContent(), before)
  const loved = page
    .locator('#verse-16')
    .getByRole('button', { name: 'Study loved: G25', exact: true })
  await loved.click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('link', { name: 'Explore G25 occurrences' }).waitFor()
  await modal.getByRole('heading', { name: 'STEPBible word senses' }).waitFor()
  await modal.getByText('to love', { exact: false }).first().waitFor()
  await page.screenshot({ path: 'tmp/strongs-word-desktop.png' })
  await page.keyboard.press('Escape')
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
  await page.getByLabel('Strong’s word study', { exact: true }).check()
  await page.getByRole('button', { name: 'Word study (Genesis 4:22)', exact: true }).click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('region', { name: 'CrossWire source wording' }).waitFor()
  await modal.locator('.strong-source-wording button').first().click()
  await modal.locator('.strong-entry').first().waitFor()
})
