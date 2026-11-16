import { test } from '@japa/runner'

test('Reader threads follow passages, retain translation, restore history and work on mobile', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=matthew&chapter=4&verse=4&translation=web')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('tab', { name: 'Threads', exact: true }).click()
  const pane = page.getByRole('tabpanel', { name: 'Threads', exact: true })
  await pane.getByRole('heading', { name: 'Matthew 4:4', exact: true }).waitFor()
  const follow = pane.getByRole('link', { name: 'Read Deuteronomy 8:3', exact: true })
  await follow.waitFor()
  assert.include((await follow.getAttribute('href'))!, 'translation=web')
  await pane.getByLabel('Thread direction').selectOption('incoming')
  await pane.getByText(/connections · Pointed to by/).waitFor()
  await pane.getByLabel('Thread direction').selectOption('outgoing')
  await follow.waitFor()
  await page.screenshot({ path: 'tmp/reader-threads-desktop.png', fullPage: true })
  await follow.click()
  await page.getByRole('heading', { name: 'Deuteronomy 8', exact: true }).waitFor()
  await pane.getByRole('heading', { name: 'Deuteronomy 8:3', exact: true }).waitFor()
  assert.equal(await page.getByLabel('Translation', { exact: true }).inputValue(), 'web')
  await page.goBack()
  await pane.getByRole('heading', { name: 'Matthew 4:4', exact: true }).waitFor()
  await page.reload()
  await pane.getByRole('heading', { name: 'Matthew 4:4', exact: true }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('tab', { name: 'Threads', exact: true }).click()
  await pane.getByLabel('Thread verse').selectOption('5')
  await pane.getByRole('heading', { name: 'Matthew 4:5', exact: true }).waitFor()
  await pane.getByLabel('Community votes').selectOption('all')
  await pane.getByRole('button', { name: /Threads for verse 6:/ }).click()
  await pane.getByRole('heading', { name: 'Matthew 4:6', exact: true }).waitFor()
  assert.equal(await pane.getByLabel('Community votes').inputValue(), 'all')
  assert.isTrue(
    await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth')
  )
  await page.screenshot({ path: 'tmp/reader-threads-mobile.png', fullPage: true })
})

test('Reader threads expose empty results and retry a failed request', async ({
  browserContext,
}) => {
  const page = await browserContext.visit(
    '/bible?book=genesis&chapter=1&threads=outgoing&threadVerse=13'
  )
  await page.setViewportSize({ width: 1440, height: 1000 })
  const pane = page.getByRole('tabpanel', { name: 'Threads', exact: true })
  await pane
    .getByText(
      'No connections for this verse with these filters. Try all connections or another direction.'
    )
    .waitFor()
  await page.route('**/bible/threads?**', (route) => route.abort())
  await pane.getByLabel('Thread verse').selectOption('1')
  await pane.getByRole('button', { name: 'Retry threads' }).waitFor()
  await page.unroute('**/bible/threads?**')
  await pane.getByRole('button', { name: 'Retry threads' }).click()
  await pane.getByRole('list', { name: 'Connected passages' }).waitFor()
})

test('Threads handle verses omitted or numbered differently in a translation', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit(
    '/bible?book=acts&chapter=8&translation=rv&threads=outgoing&threadVerse=37'
  )
  await page.setViewportSize({ width: 1440, height: 1000 })
  const pane = page.getByRole('tabpanel', { name: 'Threads', exact: true })
  await pane.getByText('This verse is not present in the selected translation.').waitFor()
  await pane.getByText(/connections · Points to/).waitFor()
  await pane.getByLabel('Thread verse').selectOption('38')
  await pane.getByRole('heading', { name: 'Acts 8:38', exact: true }).waitFor()
  await page.goto('/bible?book=romans&chapter=14&verse=24&translation=webu')
  await page.getByRole('tab', { name: 'Threads', exact: true }).click()
  await pane
    .getByText(
      'Threads use KJV verse numbering. Cross-references are not available for this verse number in this edition.'
    )
    .waitFor()
  assert.isFalse(await pane.getByRole('button', { name: 'Retry threads' }).isVisible())
  await page.reload()
  await page.getByRole('heading', { name: 'Romans 14', exact: true }).waitFor()
})
