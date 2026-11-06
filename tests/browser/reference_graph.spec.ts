import { test } from '@japa/runner'

test('Graph maps all books, filters a source book and follows exact verse references on desktop and mobile', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/cross-references')
  await page.setViewportSize({ width: 1600, height: 1100 })
  await page
    .getByRole('navigation', { name: 'Reference views' })
    .getByRole('link', { name: 'Graph', exact: true })
    .click()
  await page.getByText('344,794 verse connections shown', { exact: true }).waitFor()
  assert.equal(await page.locator('.reference-graph__books button').count(), 66)
  await page.screenshot({ path: 'tmp/reference-graph-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Show connections from Matthew', exact: true }).click()
  await page.getByRole('heading', { name: 'Matthew', exact: true }).waitFor()
  assert.equal(await page.getByRole('combobox', { name: 'Source book' }).inputValue(), 'matthew')
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('Matthew 4:4')
  await page.getByRole('button', { name: 'Map verse', exact: true }).click()
  await page.getByRole('article', { name: 'Deuteronomy 8:3', exact: true }).waitFor()
  await page.getByText(/^[\d,]+ verse connections shown$/).waitFor()
  await page.screenshot({ path: 'tmp/reference-graph-verse.png', fullPage: true })
  await page
    .getByRole('article', { name: 'Deuteronomy 8:3', exact: true })
    .getByRole('link', { name: 'Deuteronomy 8:3', exact: true })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('heading', { name: 'Deuteronomy 8', exact: true })
    .waitFor()
  assert.include(
    await page.getByRole('dialog').locator('[aria-current="location"]').innerText(),
    'bread only'
  )
  await page.keyboard.press('Escape')
  await page
    .getByRole('link', { name: 'Map connections from Deuteronomy 8:3', exact: true })
    .click()
  await page.locator('#graph-title').filter({ hasText: 'Deuteronomy 8:3' }).waitFor()
  await page
    .getByRole('navigation', { name: 'Reference views' })
    .getByRole('link', { name: 'Cross', exact: true })
    .click()
  await page.locator('#connections-title').filter({ hasText: 'Deuteronomy 8:3' }).waitFor()
  await page
    .getByRole('navigation', { name: 'Reference views' })
    .getByRole('link', { name: 'Graph', exact: true })
    .click()
  await page.locator('#graph-title').filter({ hasText: 'Deuteronomy 8:3' }).waitFor()
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('John 3:16')
  await page.getByRole('button', { name: 'Map verse', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Connection pages' })
    .getByRole('link', { name: 'Next', exact: true })
    .click()
  await page.getByText(/^Page 2 of/).waitFor()
  await page.reload()
  await page.getByText(/^Page 2 of/).waitFor()
  assert.equal(await page.getByRole('searchbox', { name: 'Bible verse' }).inputValue(), 'John 3:16')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByText(/^[\d,]+ verse connections shown$/).waitFor()
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  assert.isTrue(
    await page.evaluate<boolean>(
      "document.querySelector('.reference-graph__scroll').scrollWidth > document.querySelector('.reference-graph__scroll').clientWidth"
    )
  )
  await page.getByRole('combobox', { name: 'Source book' }).selectOption('revelation')
  await page.getByRole('heading', { name: 'Revelation', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Show all Scripture', exact: true }).click()
  await page.getByText('344,794 verse connections shown', { exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/reference-graph-mobile.png', fullPage: true })
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('Genesis 1:13')
  await page.getByRole('button', { name: 'Map verse', exact: true }).click()
  await page.getByText('0 verse connections shown', { exact: true }).waitFor()
  await page
    .getByText('No cross-references in this dataset for Genesis 1:13. Try another verse.')
    .waitFor()
  await page.getByRole('searchbox', { name: 'Bible verse' }).fill('John 3:999')
  await page.getByRole('button', { name: 'Map verse', exact: true }).click()
  await page.getByRole('alert').filter({ hasText: 'Enter a single Bible verse' }).waitFor()
})

test('Graph recovers a failed data request and supports keyboard selection and dark mode', async ({
  browserContext,
  assert,
}) => {
  let requests = 0
  await browserContext.route('**/cross-references/graph-data', async (route) => {
    requests++
    if (requests === 1) await route.fulfill({ status: 503, body: 'Unavailable' })
    else await route.continue()
  })
  const page = await browserContext.visit('/cross-references?view=graph')
  await page.getByRole('alert').filter({ hasText: 'We couldn’t load the connections.' }).waitFor()
  await page.getByRole('button', { name: 'Try again', exact: true }).click()
  await page.getByText('344,794 verse connections shown', { exact: true }).waitFor()
  assert.equal(requests, 2)
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await page.screenshot({ path: 'tmp/reference-graph-dark.png', fullPage: true })
  const genesis = page.getByRole('button', { name: 'Show connections from Genesis', exact: true })
  await genesis.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('heading', { name: 'Genesis', exact: true }).waitFor()
  assert.equal(await genesis.getAttribute('aria-pressed'), 'true')
  await page.reload()
  await page.getByRole('heading', { name: 'Genesis', exact: true }).waitFor()
  assert.equal(await page.getByRole('combobox', { name: 'Source book' }).inputValue(), 'genesis')
})
