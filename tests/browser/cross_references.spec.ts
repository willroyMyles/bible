import { test } from '@japa/runner'

test('Cross References supports verse lookup, context, following links, history and mobile layout', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/dashboard')
  await page.getByRole('link', { name: 'Cross-references', exact: true }).click()
  await page.getByRole('heading', { name: 'Find a Bible verse', exact: true }).waitFor()
  assert.equal(await page.getByRole('searchbox', { name: 'Bible verse' }).inputValue(), '')
  assert.equal(
    await page.getByRole('navigation', { name: 'Recent references' }).getByRole('link').count(),
    0
  )
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('Matthew 4:4')
  await page.getByRole('button', { name: 'Find connections' }).click()
  await page.getByRole('heading', { name: 'Matthew 4:4', exact: true, level: 2 }).waitFor()
  const source = page.getByRole('article', { name: 'Deuteronomy 8:3', exact: true })
  await source.getByRole('link', { name: 'Read in context', exact: true }).click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('heading', { name: 'Deuteronomy 8', exact: true }).waitFor()
  assert.include(await modal.locator('[aria-current="location"]').innerText(), 'bread only')
  await page.keyboard.press('Escape')
  await source
    .getByRole('link', { name: 'Explore connections from Deuteronomy 8:3', exact: true })
    .click()
  await page.getByRole('heading', { name: 'Deuteronomy 8:3', exact: true, level: 2 }).waitFor()
  await page.goBack()
  await page.getByRole('heading', { name: 'Matthew 4:4', exact: true, level: 2 }).waitFor()
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('John 3:16')
  await page.getByRole('button', { name: 'Find connections' }).click()
  await page.getByRole('heading', { name: 'John 3:16', exact: true }).waitFor()
  await page
    .getByRole('navigation', { name: 'Connection pages' })
    .getByRole('link', { name: 'Next', exact: true })
    .click()
  await page.getByText(/^Page 2 of/).waitFor()
  await page.getByRole('link', { name: 'Old Testament', exact: true }).click()
  await page
    .locator('.reference-filters a[aria-current="page"]')
    .filter({ hasText: 'Old Testament' })
    .waitFor()
  await page.reload()
  assert.equal(await page.getByRole('searchbox', { name: 'Bible verse' }).inputValue(), 'John 3:16')
  assert.equal(
    await page
      .getByRole('link', { name: 'Old Testament', exact: true })
      .getAttribute('aria-current'),
    'page'
  )
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/cross-references-mobile.png', fullPage: true })
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('John 3:999')
  await page.getByRole('button', { name: 'Find connections' }).click()
  await page.getByRole('alert').filter({ hasText: 'Enter a single Bible verse' }).waitFor()
  await page
    .getByRole('navigation', { name: 'Recent references' })
    .getByRole('link', { name: 'Matthew 4:4', exact: true })
    .click()
  await page.getByRole('heading', { name: 'Matthew 4:4', exact: true, level: 2 }).waitFor()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/cross-references-desktop.png', fullPage: true })
})

test('Recent references retain ten unique searches and clicked passages only in this browser', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/cross-references')
  const history = page.getByRole('navigation', { name: 'Recent references' })
  for (let verse = 1; verse <= 11; verse++) {
    await page.getByRole('searchbox', { name: 'Bible verse' }).fill(`Genesis 1:${verse}`)
    await page.getByRole('button', { name: 'Find connections' }).click()
    await history.getByRole('link', { name: `Genesis 1:${verse}`, exact: true }).waitFor()
  }
  assert.equal(await history.getByRole('link').count(), 10)
  assert.equal(await history.getByRole('link').first().innerText(), 'Genesis 1:11')
  assert.equal(await history.getByRole('link', { name: 'Genesis 1:1', exact: true }).count(), 0)
  await history.getByRole('link', { name: 'Genesis 1:5', exact: true }).click()
  await page.getByRole('heading', { name: 'Genesis 1:5', exact: true, level: 2 }).waitFor()
  assert.equal(await history.getByRole('link').first().innerText(), 'Genesis 1:5')
  assert.equal(await history.getByRole('link').count(), 10)
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('Matthew 4:4')
  await page.getByRole('button', { name: 'Find connections' }).click()
  await page.getByRole('heading', { name: 'Matthew 4:4', exact: true, level: 2 }).waitFor()
  await page
    .getByRole('article', { name: 'John 6:31–59', exact: true })
    .getByRole('link', { name: 'Read in context' })
    .click()
  await page.getByRole('dialog').getByRole('heading', { name: 'John 6', exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await history.getByRole('link').first().innerText(), 'John 6:31-59')
  await page.reload()
  await history.getByRole('link', { name: 'John 6:31-59', exact: true }).waitFor()
  assert.equal(await history.getByRole('link').first().innerText(), 'John 6:31-59')
  assert.equal(await history.getByRole('link').count(), 10)
  const saved = await page.evaluate<string>("localStorage.getItem('bible.cross-reference-history')")
  assert.equal(JSON.parse(saved).length, 10)
  await history.getByRole('link', { name: 'John 6:31-59', exact: true }).click()
  await page.getByRole('dialog').getByRole('heading', { name: 'John 6', exact: true }).waitFor()
  assert.equal(await page.getByRole('dialog').locator('[aria-current="location"]').count(), 29)
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('John 3:999')
  await page.getByRole('button', { name: 'Find connections' }).click()
  await page.getByRole('alert').filter({ hasText: 'Enter a single Bible verse' }).waitFor()
  assert.equal(
    await page.evaluate<string>("localStorage.getItem('bible.cross-reference-history')"),
    saved
  )
  await page.evaluate("localStorage.setItem('bible.cross-reference-history', 'malformed')")
  await page.reload()
  await page.getByText('References you search or open will appear here.').waitFor()
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('John 3:16')
  await page.getByRole('button', { name: 'Find connections' }).click()
  await history.getByRole('link', { name: 'John 3:16', exact: true }).waitFor()
})
