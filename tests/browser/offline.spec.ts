import { test } from '@japa/runner'
import { translations } from '../../shared/reader_study.js'

test('download opens unseen passages, notes and search after a cold offline start', async ({
  browserContext,
  assert,
}) => {
  const first = await browserContext.visit('/bible?book=genesis&chapter=1')
  await first.getByRole('button', { name: 'Download Bible', exact: true }).click()
  await first.getByText('Ready offline', { exact: true }).waitFor({ timeout: 20000 })
  await first.context().setOffline(true)
  const page = await browserContext.newPage()
  await first.close()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/bible?book=john&chapter=3&translation=bsb&verse=16')
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor({ timeout: 7000 })
  assert.isTrue(
    await page.evaluate<boolean>(
      `JSON.parse(document.querySelector('script[data-page]').textContent).props.offline`
    )
  )
  assert.include(await page.locator('#verse-16').innerText(), 'God')
  await page.getByRole('link', { name: 'Next chapter: John 4', exact: true }).click()
  await page.getByRole('heading', { name: 'John 4', exact: true }).waitFor()
  await page.getByLabel('Translation', { exact: true }).selectOption('kjv')
  await page.waitForURL(/translation=kjv/)
  const search = page.getByRole('combobox', { name: 'Search all tabs or jump to a verse' })
  await page.getByRole('button', { name: 'Global search', exact: true }).click()
  await search.fill('only begotten son')
  await page
    .getByRole('group', { name: 'Bible · KJV' })
    .getByRole('option', { name: /John 3:16/ })
    .first()
    .waitFor()
  await search.fill('Psalm 23:1–3')
  await page.getByRole('option', { name: /Jump to passage/ }).click()
  await page.getByRole('heading', { name: 'Psalms 23', exact: true }).waitFor()
  assert.include(await page.locator('#verse-1').innerText(), 'shepherd')
  const navigation = page.getByRole('navigation', { name: 'Chapter navigation' })
  await navigation.getByRole('button', { name: 'Mark as read', exact: true }).click()
  await navigation.getByRole('button', { name: 'Read', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Annotate Psalms 23:1', exact: true }).click()
  await page.getByLabel('Verse note', { exact: true }).fill('A note written offline')
  await page.getByRole('button', { name: 'Save annotation', exact: true }).click()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.reload()
  await navigation.getByRole('button', { name: 'Read', exact: true }).waitFor()
  await page.getByRole('link', { name: 'Study notes', exact: true }).click()
  await page.getByRole('heading', { name: 'Study notes', exact: true }).waitFor()
  await page
    .getByText(/A note written offline/)
    .first()
    .waitFor({ timeout: 5000 })
  await page.goto('/dashboard')
  await page.getByRole('heading', { name: 'Study dashboard', exact: true }).waitFor()
  await page.goto('/')
  await page.getByRole('heading', { name: 'Psalms 23', exact: true }).waitFor()
  const chapters = await page.evaluate<
    string[]
  >(`Promise.all(${JSON.stringify(translations.map((t) => t.code))}.map(async code => {
    const response = await fetch('/bible/chapter?book=revelation&chapter=22&translation=' + code)
    const chapter = await response.json()
    return chapter.next === null && chapter.verses.length ? chapter.translation : ''
  }))`)
  assert.deepEqual(
    chapters,
    translations.map((t) => t.code)
  )
  await page.goto('/bible?book=acts&chapter=8&verse=37&translation=rv')
  await page.getByRole('link', { name: 'Open in KJV' }).click()
  await page.locator('#verse-37').waitFor()
  await page.setViewportSize({ width: 375, height: 820 })
  assert.isTrue(await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'))
  await page.goto('/settings/account')
  await page.getByRole('heading', { name: 'Unavailable offline' }).waitFor()
  await page.getByRole('link', { name: 'Open Bible', exact: true }).click()
  await page.locator('#chapter-title').waitFor()
  await page.context().setOffline(false)
  await page.getByRole('button', { name: 'Offline · Retry', exact: true }).click()
  await page
    .getByRole('button', { name: 'Offline · Retry', exact: true })
    .waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Reading settings' }).click()
  await page.getByRole('button', { name: 'Remove download' }).click()
  await page.getByRole('button', { name: /Download Bible ·/ }).waitFor()
  assert.deepEqual(errors, [])
  assert.isFalse(
    await page.evaluate<boolean>(
      "caches.keys().then(keys => keys.some(key => key.startsWith('bible-offline-')))"
    )
  )
}).timeout(60000)

test('a failed download is retryable and never reports a partial Bible as ready', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=1')
  const context = page.context()
  const pattern = '**/assets/offline-kjv-*.bin'
  await context.route(pattern, (route) => route.abort())
  await page.getByRole('button', { name: 'Download Bible', exact: true }).click()
  const retry = page.getByRole('button', { name: 'Retry download', exact: true })
  await retry.waitFor({ timeout: 10000 })
  assert.isFalse(
    await page.evaluate<boolean>(
      "caches.keys().then(keys => keys.some(key => key.startsWith('bible-offline-')))"
    )
  )
  await context.unroute(pattern)
  await retry.click()
  await page.getByText('Ready offline', { exact: true }).waitFor({ timeout: 20000 })
  await context.setOffline(true)
  await page.getByRole('link', { name: 'Study notes', exact: true }).click()
  await page.getByRole('heading', { name: 'Study notes', exact: true }).waitFor({ timeout: 5000 })
}).timeout(50000)

test('saved tools resolve topics, previews, commentary, links and family members without network access', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/dashboard')
  page.setDefaultTimeout(8000)
  await page.setViewportSize({ width: 1440, height: 980 })
  await page.getByRole('button', { name: 'Download Bible', exact: true }).click()
  await page.getByText('Ready offline', { exact: true }).waitFor()
  await page.context().setOffline(true)
  await page.goto('/reference?search=worry')
  await page.getByRole('heading', { name: 'Anxiety', exact: true }).waitFor()
  await page.getByRole('link', { name: 'Philippians 4:6-7', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('heading', { name: 'Philippians 4', exact: true })
    .waitFor()
  await page.goto('/bible?book=john&chapter=3')
  await page.getByRole('button', { name: 'Analyze passage John 3:1', exact: true }).click()
  const analysis = page.getByRole('tabpanel', { name: 'Analysis', exact: true })
  await analysis.getByRole('heading', { name: 'Who is the writer?', exact: true }).waitFor()
  assert.include(await analysis.innerText(), 'Nicodemus')
  await page.goto('/bible?book=matthew&chapter=4&translation=web&verse=4&threads=outgoing')
  await page.getByRole('tab', { name: 'Threads', exact: true }).click()
  const threads = page.getByRole('tabpanel', { name: 'Threads', exact: true })
  await threads.getByLabel('Thread direction').selectOption('incoming')
  await threads.getByText('16 connections · Pointed to by').waitFor()
  assert.include(await threads.getByRole('listitem').first().innerText(), 'Yahweh’s mouth')
  await threads.getByRole('link', { name: 'Show in Graph' }).click()
  await page.getByText('16 verse connections shown', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'Return to Matthew 4:4 · WEB' }).click()
  await threads.getByText('16 connections · Pointed to by').waitFor()
  await page.getByRole('link', { name: 'Read Deuteronomy 8:3', exact: true }).click()
  await page.getByRole('heading', { name: 'Deuteronomy 8', exact: true }).waitFor()
  await page.getByRole('link', { name: 'Cross References', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Reference views' })
    .getByRole('link', { name: 'Graph', exact: true })
    .click()
  await page.getByText('344,799 verse connections shown', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'Family tree', exact: true }).click()
  await page.getByRole('button', { name: 'Select Cain', exact: true }).click()
  await page.getByRole('heading', { name: 'Cain', exact: true }).waitFor()
}).timeout(60000)

test('Ready offline opens the saved inventory online and offline', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  page.setDefaultTimeout(10000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('button', { name: 'Download Bible', exact: true }).click()
  const ready = page.getByRole('link', { name: 'Ready offline', exact: true })
  await ready.click({ timeout: 20000 })
  const heading = page.getByRole('heading', { name: 'Offline downloads' })
  await heading.waitFor()
  await page.getByText(/translations saved in this browser · [\d.]+ MB/).waitFor()
  const editions = page.getByRole('region', { name: 'Downloaded translations' })
  assert.equal(await editions.getByRole('link').count(), translations.length)
  for (const { code, name } of translations) {
    assert.equal(
      await editions.getByText(name, { exact: true }).locator('..').getAttribute('href'),
      '/bible?translation=' + code
    )
  }
  await page.screenshot({
    path: 'tmp/downloads-desktop.png',
    fullPage: true,
    animations: 'disabled',
  })
  await page.getByRole('link', { name: 'Open Bible', exact: true }).click()
  await page.getByRole('button', { name: 'Reading settings' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Ready offline' }).click()
  await heading.waitFor()
  await page.context().setOffline(true)
  await page.reload()
  await heading.waitFor()
  await editions.waitFor()
  assert.equal(await page.getByRole('button', { name: 'Remove download' }).count(), 0)
  await page.setViewportSize({ width: 375, height: 820 })
  assert.isTrue(await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'))
  await page.screenshot({
    path: 'tmp/downloads-mobile.png',
    fullPage: true,
    animations: 'disabled',
  })
  await editions.getByRole('link', { name: /Berean Standard Bible/ }).click()
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  assert.equal(await page.getByLabel('Translation', { exact: true }).inputValue(), 'bsb')
  await page.getByRole('button', { name: 'Expand navigation' }).click()
  await ready.click()
  await heading.waitFor()
  await page.context().setOffline(false)
  await page.reload()
  await page.getByRole('button', { name: 'Remove download' }).click()
  await page.getByRole('button', { name: /Download Bible ·/ }).waitFor()
  assert.equal(await editions.count(), 0)
}).timeout(50000)
