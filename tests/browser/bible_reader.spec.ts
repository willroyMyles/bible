import { test } from '@japa/runner'

test('Bible tab expands books, loads chapters, restores history, and works on mobile', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/dashboard')
  await page.getByRole('link', { name: 'Bible', exact: true }).click()
  await page.getByRole('heading', { name: 'Genesis 1', exact: true }).waitFor()
  assert.equal(await page.locator('.bible-verses p').count(), 31)
  assert.equal(
    await page.getByRole('link', { name: 'Bible', exact: true }).getAttribute('aria-current'),
    'page'
  )
  await page.locator('summary').filter({ hasText: 'Exodus' }).click()
  await page.getByRole('link', { name: 'Exodus 2', exact: true }).click()
  await page.getByRole('heading', { name: 'Exodus 2', exact: true }).waitFor()
  assert.equal(await page.locator('.bible-verses p').count(), 25)
  assert.equal(
    await page.getByRole('link', { name: 'Exodus 2', exact: true }).getAttribute('aria-current'),
    'page'
  )
  await page.reload()
  await page.getByRole('heading', { name: 'Exodus 2', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Next chapter: Exodus 3', exact: true }).click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'Exodus 3', exact: true }).waitFor()
  await page.goBack()
  await page.getByRole('heading', { name: 'Exodus 2', exact: true }).waitFor()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/bible-reader-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('summary').filter({ hasText: 'Jude' }).click()
  await page.getByRole('link', { name: 'Jude 1', exact: true }).click()
  await page.getByRole('heading', { name: 'Jude 1', exact: true }).waitFor()
  assert.isTrue(
    await page.evaluate<boolean>(
      'document.getElementById("chapter-title").getBoundingClientRect().top >= 0 && document.getElementById("chapter-title").getBoundingClientRect().bottom <= window.innerHeight'
    )
  )
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/bible-reader-mobile.png', fullPage: true })
})
