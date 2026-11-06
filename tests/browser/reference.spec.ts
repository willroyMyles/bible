import { test } from '@japa/runner'

test('Topics navigation, topic search, cross-references, chapter preview, and mobile layout', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/dashboard')
  await page.getByRole('link', { name: 'Topics', exact: true }).click()
  await page.getByRole('heading', { name: 'Topics', exact: true }).waitFor()
  await page.getByRole('heading', { name: 'Faith', exact: true }).waitFor()
  assert.equal(
    await page.getByRole('link', { name: 'Topics', exact: true }).getAttribute('aria-current'),
    'page'
  )
  await page.getByRole('searchbox', { name: 'Search categories' }).fill('worry')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('heading', { name: 'Anxiety', exact: true }).waitFor()
  await page.getByRole('link', { name: 'New Testament', exact: true }).click()
  await page.getByText('3 of 4 selected passages', { exact: true }).waitFor()
  assert.equal(await page.getByRole('link', { name: 'Psalms 55:22', exact: true }).count(), 0)
  await page.reload()
  await page.getByText('3 of 4 selected passages', { exact: true }).waitFor()
  assert.equal(await page.getByRole('searchbox').inputValue(), 'worry')
  await page.getByRole('link', { name: 'Philippians 4:6-7', exact: true }).click()
  const modal = page.getByRole('dialog')
  await modal.getByRole('heading', { name: 'Philippians 4', exact: true }).waitFor()
  assert.equal(await modal.locator('[aria-current="location"]').count(), 2)
  assert.include(await modal.locator('[aria-current="location"]').first().innerText(), 'prayer')
  await page.keyboard.press('Escape')
  await modal.waitFor({ state: 'hidden' })
  await page
    .getByRole('article', { name: 'Philippians 4:6-7' })
    .getByRole('link', { name: 'Peace', exact: true })
    .click()
  await page.getByRole('heading', { name: 'Peace', exact: true }).waitFor()
  await page.goBack()
  await page.getByRole('heading', { name: 'Anxiety', exact: true }).waitFor()
  await page.getByRole('searchbox').fill('no-such-category')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('heading', { name: 'No matching categories' }).waitFor()
  await page.getByRole('link', { name: 'Browse all categories' }).click()
  await page.getByRole('heading', { name: 'Faith', exact: true }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page
    .getByRole('navigation', { name: 'Categories', exact: true })
    .getByRole('link', { name: /^Love/ })
    .click()
  await page.getByRole('heading', { name: 'Love', exact: true }).waitFor()
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/reference-mobile.png', fullPage: true })
  await page.getByRole('link', { name: 'John 3:16-17', exact: true }).click()
  await modal.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  await modal.getByRole('link', { name: 'Open in Bible reader' }).click()
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  assert.equal(await page.locator('.bible-verse--highlighted').count(), 2)
  await page.goBack()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('heading', { name: 'Love', exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/reference-desktop.png', fullPage: true })
})
