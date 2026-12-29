import db from '@adonisjs/lucid/services/db'
import { saveDevotionals } from '#services/devotionals'
import { parseImpactusPost } from '#services/impactus_parser'
import { impactusPost } from '../fixtures/impactus.js'
import { test } from '@japa/runner'
import { translations } from '../../shared/reader_study.js'

test('download opens unseen passages, notes and search after a cold offline start', async ({
  browserContext,
  assert,
}) => {
  const first = await browserContext.visit('/bible?book=genesis&chapter=1')
  await first.getByRole('link', { name: 'Offline downloads', exact: true }).click()
  await first.getByText('More translations', { exact: true }).click()
  await first.getByLabel('All additional translations').check()
  await first.getByLabel('Names & devotionals').check()
  await first.getByRole('button', { name: 'Download selection' }).click()
  await first.getByText('Ready offline', { exact: true }).waitFor({ timeout: 20000 })
  await first.context().setOffline(true)
  const page = await browserContext.newPage()
  await first.close()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/bible?book=john&chapter=3&translation=bsb&verse=16')
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor({ timeout: 7000 })
  await page.getByRole('button', { name: 'Offline · Retry' }).waitFor()
  assert.isTrue(
    await page.evaluate<boolean>(
      `JSON.parse(document.querySelector('script[data-page]').textContent).props.offlineBundles.includes('bsb')`
    )
  )
  assert.include(await page.locator('#verse-16').innerText(), 'God')
  await page.getByRole('button', { name: 'Next chapter: John 4', exact: true }).click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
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
  await page.getByRole('link', { name: 'Notebook', exact: true }).click()
  await page.getByRole('heading', { name: 'Notebook', exact: true }).waitFor()
  await page
    .getByText(/A note written offline/)
    .first()
    .waitFor({ timeout: 5000 })
  const notebook = page.getByRole('tabpanel', { name: 'All notes' })
  await notebook.getByRole('button', { name: 'Ask a question' }).click()
  await notebook.getByLabel('Your question').fill('What did I learn offline?')
  await notebook.getByRole('button', { name: 'Save question' }).click()
  await notebook.getByLabel('Add an answer').fill('A reflection while offline')
  await notebook.getByRole('button', { name: 'Save answer' }).click()
  await notebook
    .getByRole('list', { name: 'Answers' })
    .getByText('A reflection while offline')
    .waitFor()
  await page.getByText(/Saved in this browser · Export/).waitFor()
  await page.reload()
  await notebook
    .getByRole('list', { name: 'Answers' })
    .getByText('A reflection while offline')
    .waitFor()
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
  const currentPassage = page.url()
  const searchChapter = page.getByRole('searchbox', { name: 'Search chapter' })
  await searchChapter.fill('God')
  const retry = page.getByRole('button', { name: 'Offline · Retry', exact: true })
  await retry.waitFor()
  await page.context().setOffline(false)
  await retry.waitFor({ state: 'hidden', timeout: 5000 })
  assert.equal(page.url(), currentPassage)
  assert.equal(await searchChapter.inputValue(), 'God')
  await page.getByRole('button', { name: 'Reading settings' }).click()
  await page.getByRole('button', { name: 'Remove download' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Offline downloads' }).waitFor()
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
  const fail = Promise.withResolvers<void>()
  await context.route(pattern, async (route) => {
    await fail.promise
    await route.abort()
  })
  const sidebar = page.locator('.app-sidebar').getByRole('button', { name: 'Check for updates' })
  await sidebar.waitFor()
  await page.getByRole('link', { name: 'Offline downloads', exact: true }).click()
  const check = page.locator('.page__header').getByRole('button', { name: 'Check for updates' })
  await check.waitFor()
  try {
    await page.getByRole('button', { name: 'Download selection' }).click()
    await page.getByRole('progressbar', { name: 'Bible download progress' }).waitFor()
    assert.isTrue(await sidebar.isVisible())
    await check.click()
    await page.getByText('You’re up to date.').waitFor()
  } finally {
    fail.resolve()
  }
  const retry = page.getByRole('button', { name: 'Retry download', exact: true })
  await retry.waitFor({ timeout: 10000 })
  assert.isTrue(await check.isEnabled())
  assert.isTrue(await sidebar.isVisible())
  assert.isFalse(
    await page.evaluate<boolean>(
      "caches.keys().then(keys => keys.some(key => key.startsWith('bible-offline-')))"
    )
  )
  await context.unroute(pattern)
  await retry.click()
  await page.getByText('Ready offline', { exact: true }).waitFor({ timeout: 20000 })
  await context.setOffline(true)
  await page.locator('.page__header .offline-check:disabled').waitFor()
  await page.getByRole('link', { name: 'Notebook', exact: true }).click()
  await page.getByRole('heading', { name: 'Notebook', exact: true }).waitFor({ timeout: 5000 })
}).timeout(50000)

test('saved tools resolve topics, previews, commentary, links and family members without network access', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/dashboard')
  page.setDefaultTimeout(8000)
  await page.setViewportSize({ width: 1440, height: 980 })
  await page.getByRole('link', { name: 'Offline downloads', exact: true }).click()
  await page.getByText('More translations', { exact: true }).click()
  await page.getByLabel('World English Bible (WEB)', { exact: true }).check()
  await page.getByLabel('Commentary & cross-references').check()
  await page.getByRole('button', { name: 'Download selection' }).click()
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
  await page.getByRole('tab', { name: 'Cross-references', exact: true }).click()
  const threads = page.getByRole('tabpanel', { name: 'Cross-references', exact: true })
  await threads.getByLabel('Thread direction').selectOption('incoming')
  await threads.getByText('16 connections · Pointed to by').waitFor()
  assert.include(await threads.getByRole('listitem').first().innerText(), 'Yahweh’s mouth')
  await threads.getByRole('link', { name: 'Show in Graph' }).click()
  await page.getByText('16 verse connections shown', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'Return to Matthew 4:4 · WEB' }).click()
  await threads.getByText('16 connections · Pointed to by').waitFor()
  await page.getByRole('link', { name: 'Read Deuteronomy 8:3', exact: true }).click()
  await page.getByRole('heading', { name: 'Deuteronomy 8', exact: true }).waitFor()
  await page.getByRole('link', { name: 'Cross-references', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Reference views' })
    .getByRole('link', { name: 'Graph', exact: true })
    .click()
  await page.getByText('344,799 verse connections shown', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'Family Tree', exact: true }).click()
  await page.getByRole('button', { name: 'Select Cain', exact: true }).click()
  await page.getByRole('heading', { name: 'Cain', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Select Kenan', exact: true }).click()
  await page.locator('.family-details').getByText('קֵינָן').waitFor()
}).timeout(60000)

test('all bundles except Names & devotionals open the saved inventory and atlas offline', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  page.setDefaultTimeout(10000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('link', { name: 'Offline downloads', exact: true }).click()
  await page.getByText('More translations', { exact: true }).click()
  await page.getByLabel('All additional translations').check()
  await page.getByLabel('Commentary & cross-references').check()
  await page.getByLabel('Word studies', { exact: true }).check()
  await page.getByLabel('Study atlas', { exact: true }).check()
  await page.getByLabel('Study plans', { exact: true }).check()
  await page.getByRole('button', { name: 'Download selection' }).click()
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
  assert.isFalse(await page.evaluate("caches.match('/offline/library').then(Boolean)"))
  const city = await page.evaluate<{ entry: string; words: { id: string }[] }>(
    "fetch('/atlas/map/place/jerusalem').then(response => response.json())"
  )
  assert.equal(city.entry, 'jerusalem')
  assert.includeMembers(
    city.words.map((word) => word.id),
    ['G2414', 'H3389']
  )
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
  // The device can regain Wi-Fi before the app server is reachable.
  await page.route('**/version.json', (route) => route.fulfill({ status: 503 }), { times: 1 })
  const probe = page.waitForResponse('**/version.json')
  await page.context().setOffline(false)
  const response = await probe
  assert.equal(response.status(), 503)
  assert.isTrue(await page.locator('.offline-status').isVisible())
  await page.evaluate("window.dispatchEvent(new Event('focus'))")
  await page.getByRole('button', { name: 'Remove download' }).click()
  await page.getByRole('button', { name: /Download everything ·/ }).waitFor()
  assert.equal(await editions.count(), 0)
}).timeout(50000)

test('the website download includes searchable devotional previews, filters and local display settings', async ({
  browserContext,
  assert,
  cleanup,
}) => {
  const ids = Array.from({ length: 13 }, (_, i) => 901300000 + i)
  cleanup(async () => {
    const rows = await db.from('devotionals').whereIn('source_id', ids).select('id')
    if (rows.length)
      await db
        .from('devotional_terms')
        .whereIn(
          'devotional_id',
          rows.map((r) => r.id)
        )
        .delete()
    await db.from('devotionals').whereIn('source_id', ids).delete()
  })
  await saveDevotionals(
    ids.map((id, i) =>
      parseImpactusPost({
        ...impactusPost(id),
        title: { rendered: 'Offline preview ' + String(i).padStart(2, '0') },
      })
    )
  )
  const first = await browserContext.visit('/')
  let interrupted = true
  await first.context().route('https://www.impactus.org/wp-json/**', async (route) => {
    if (interrupted) return route.abort()
    const include = new URL(route.request().url()).searchParams.get('include')!
    const posts = include
      .split(',')
      .map(Number)
      .filter((id) => ids.includes(id))
      .map((id) => impactusPost(id))
    await route.fulfill({ json: posts })
  })
  await first.getByRole('link', { name: 'Offline downloads' }).click()
  await first.getByRole('button', { name: /Download everything/ }).click()
  await first.getByRole('heading', { name: 'Downloaded translations' }).waitFor({ timeout: 20000 })
  await first.getByText('Finish download', { exact: true }).waitFor()
  await first.reload()
  await first.getByText('Finish download', { exact: true }).waitFor()
  interrupted = false
  await first.getByRole('button', { name: 'Download full devotionals' }).click()
  await first.getByRole('link', { name: 'Read devotionals', exact: true }).waitFor()
  await first.getByRole('button', { name: 'Update names & devotionals' }).click()
  await first.getByText('Names and devotional previews updated.').waitFor()
  await first.context().setOffline(true)
  const page = await browserContext.newPage()
  await first.close()
  page.setDefaultTimeout(8000)
  await page.goto('/settings?tab=devotionals')
  await page.getByLabel('Results per page').selectOption('12')
  await page.getByRole('button', { name: 'Save display settings' }).click()
  await page.getByText('Display settings saved offline.').waitFor()
  await page.getByRole('link', { name: 'Devotionals', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Search devotionals' }).fill('Offline preview')
  await page.getByLabel('Author').selectOption('900001')
  await page.getByLabel('Category').selectOption('900003')
  await page.getByRole('combobox', { name: 'Tag', exact: true }).selectOption('900004')
  await page.getByLabel('Sort by').selectOption('title')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByText('1–12 of 13', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'Next', exact: true }).click()
  await page.getByText('13–13 of 13', { exact: true }).waitFor()
  await page.reload()
  await page.getByRole('heading', { name: 'Offline preview 12' }).waitFor()
  await page.getByText('Read saved devotional').click()
  const article = page.locator('details.devotional-reading')
  assert.include(await article.innerText(), 'This full body must never reach previews.')
  assert.notInclude(await article.innerText(), 'danger()')
  assert.equal(await article.getByRole('link').getAttribute('href'), impactusPost(ids[12]).link)
  assert.equal(await page.locator('.devotional-preview img, .devotional-preview h2 a').count(), 0)
  await page.getByText('Scripture references', { exact: true }).click()
  await page.getByRole('link', { name: 'Joshua 1:1-9' }).click()
  await page.getByRole('heading', { name: 'Joshua 1', exact: true }).waitFor()
}).timeout(60000)

test('a single download covers word studies, plans, timeline, names and both maps', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/downloads')
  await page.context().route('https://www.impactus.org/wp-json/**', (route) => route.abort())
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(8500)
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.getByRole('button', { name: /Download everything/ }).click()
  await page.getByRole('heading', { name: 'Downloaded translations' }).waitFor({ timeout: 20000 })
  const network: string[] = []
  page.context().on('request', (request) => {
    const url = new URL(request.url())
    if (request.serviceWorker() || url.hostname === 'tile.openstreetmap.org')
      network.push(url.pathname)
  })
  await page.goto('/atlas?view=map&passage=Luke%202&scope=passage')
  await page.locator('.atlas-coast').first().waitFor()
  await page.getByRole('button', { name: 'Use online map' }).waitFor()
  await page.goto('/bible?book=john&chapter=3&verse=16')
  await page.getByRole('tab', { name: 'Interlinear', exact: true }).click()
  await page.getByRole('tabpanel', { name: 'Interlinear' }).getByText('ἠγάπησεν').waitFor()
  assert.deepEqual(network, [])
  await page.context().setOffline(true)
  await page.goto('/bible?book=john&chapter=3&verse=16')
  await page.getByRole('button', { name: 'Greek guide' }).click()
  await page.locator('#verse-16 .word-guide [lang="grc"]').filter({ hasText: 'ἠγάπησεν' }).waitFor()
  await page.getByRole('button', { name: 'Greek guide' }).click()
  await page.getByRole('button', { name: 'Strong’s word study', exact: true }).click()
  await page.locator('#verse-16').getByRole('button', { name: 'Study loved: G25' }).click()
  await page.getByRole('dialog').getByText('Compare the same word in John 3:19 (KJV)').click()
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: 'Interlinear', exact: true }).click()
  const interlinear = page.getByRole('tabpanel', { name: 'Interlinear' })
  await interlinear.getByText('ἠγάπησεν').waitFor()
  assert.include(await interlinear.locator('li').first().innerText(), 'Οὕτως')
  await page.getByRole('tab', { name: 'Saved resources' }).click()
  await page.getByLabel('Saved translation').selectOption('WEB')
  await page.getByRole('heading', { name: 'World English Bible', exact: true }).waitFor()
  await page.goto('/concordance?id=G25&book=john')
  await page.getByRole('heading', { name: 'In the Bible' }).waitFor()
  await page.goto('/timeline')
  await page.getByRole('button', { name: 'Adam', exact: true }).click()
  await page.getByRole('dialog', { name: 'Adam' }).waitFor()
  await page.goto('/study-plans')
  await page.getByRole('link', { name: 'Explore plan' }).first().click()
  await page.getByRole('link', { name: 'Start studying' }).click()
  await page.locator('.plan-transcript p').first().waitFor()
  assert.isAbove(await page.locator('.plan-transcript p').count(), 3)
  await page.getByRole('button', { name: 'Mark lesson complete' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Completed — mark incomplete' }).waitFor()
  await page.goto('/names?search=Abraham&match=exact')
  await page.getByRole('heading', { name: 'Names', exact: true }).waitFor()
  if (await page.locator('a[href^="/names/"]').count()) {
    await page.locator('a[href^="/names/"]').first().click()
    await page.getByRole('heading', { name: 'Abraham', exact: true }).waitFor()
  }
  await page.goto('/atlas?view=map&passage=Luke%202&scope=passage')
  await page.locator('.atlas-map__bible-point').first().waitFor()
  await page.locator('.atlas-coast').first().waitFor()
  await page.locator('.atlas-basemap').screenshot({ path: 'tmp/saved-map.png' })
  await page.goto('/atlas-3d/?figure=abraham')
  await page.locator('.pg h3').filter({ hasText: 'Abraham' }).waitFor()
  await page.locator('button.stop').last().click()
  await page.locator('.stop-story .study-text').waitFor()
  assert.include(await page.locator('.stop-story').innerText(), 'Genesis 22:2')
  assert.deepEqual(errors, [])
}).timeout(65000)

test('bundle changes reuse the reader and keep the last working download on failure', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/downloads')
  page.setDefaultTimeout(10000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const requests: string[] = []
  page.context().on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path.endsWith('.bin') || path.startsWith('/offline/') || path.startsWith('/atlas-3d/'))
      requests.push(path)
  })
  await page.setViewportSize({ width: 375, height: 820 })
  await page.getByText('About 4 MB').waitFor()
  await page.getByText('More translations', { exact: true }).click()
  await page.getByLabel('Berean Standard Bible (BSB)').check()
  await page.getByText('About 5.4 MB').waitFor()
  assert.isTrue(await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'))
  await page.getByRole('button', { name: 'Download selection' }).click()
  const inventory = page.getByRole('region', { name: 'Downloaded translations' })
  await inventory.waitFor()
  assert.equal(await inventory.getByRole('link').count(), 2)
  assert.equal(await page.locator('.downloads-grid a[href^="/atlas"]').count(), 0)
  assert.equal(await page.getByRole('heading', { name: 'Full devotionals' }).count(), 0)
  assert.deepEqual(requests.map((path) => path.split('-')[1]).sort(), [
    'bsb',
    'catalog',
    'family',
    'kjv',
  ])
  await page.reload()
  const edit = page.getByRole('button', { name: 'Change bundles' })
  await edit.click()
  await page.getByText('More translations', { exact: true }).click()
  const bsb = page.getByLabel('Berean Standard Bible (BSB)')
  assert.isTrue(await bsb.isChecked())
  await bsb.uncheck()
  await page.getByLabel('Study plans', { exact: true }).check()
  const pattern = '**/assets/offline-plans-*.bin'
  await page.context().route(pattern, (route) => route.abort())
  const update = page.getByRole('button', { name: 'Update download' })
  await update.click()
  await page.getByText(/previous download is still available/).waitFor()
  await page.context().unroute(pattern)
  const files = () =>
    page.evaluate<string[]>("caches.match('/offline-manifest').then(response => response.json())")
  const original = await files()
  assert.isTrue(original.some((path) => path.includes('offline-bsb-')))
  requests.length = 0
  await page.getByRole('button', { name: 'Retry download' }).click()
  await inventory.waitFor()
  assert.deepEqual(
    requests.map((path) => path.split('-')[1]),
    ['plans']
  )
  const updated = await files()
  assert.isFalse(updated.some((path) => path.includes('offline-bsb-')))
  assert.equal(await inventory.getByRole('link').count(), 1)
  await edit.click()
  await page.getByLabel('Study plans', { exact: true }).uncheck()
  await update.click()
  await inventory.waitFor()
  await page.context().setOffline(true)
  await page.goto('/bible?book=john&chapter=3&translation=bsb')
  await page.getByText(/Showing KJV because BSB/).waitFor()
  assert.equal(await page.locator('#reader-translation option').count(), 1)
  assert.equal(await page.getByRole('tab', { name: 'Interlinear' }).count(), 0)
  assert.include(await page.locator('#verse-16').innerText(), 'only begotten Son')
  const matches = await page.evaluate<string[]>(
    "fetch('/search?q=only+begotten+son').then(r => r.json()).then(data => data.groups.map(g => g.label))"
  )
  assert.include(matches, 'Bible · KJV')
  await page.goto('/study-plans')
  await page.getByRole('heading', { name: 'Unavailable offline' }).waitFor()
  await page.getByRole('link', { name: 'View downloads' }).click()
  await inventory.waitFor()
  assert.deepEqual(errors, [])
}).timeout(50000)

test('while online, reading and searching use downloads and missing editions still use the server', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/downloads')
  page.setDefaultTimeout(8000)
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.getByRole('button', { name: 'Download selection' }).click()
  await page.getByRole('link', { name: 'Ready offline', exact: true }).waitFor({ timeout: 20000 })

  // Chromium reports both the page request and the service worker's actual network request.
  const network: string[] = []
  const checks: string[] = []
  page.context().on('request', (request) => {
    const url = new URL(request.url())
    if (request.serviceWorker()) network.push(url.pathname + url.search)
    if (url.pathname === '/version.json') checks.push(url.pathname)
  })
  const launch = await page.goto('/bible')
  assert.isTrue(launch?.fromServiceWorker())
  await page.getByRole('heading', { name: 'Genesis 1', exact: true }).waitFor()
  assert.isTrue(await page.evaluate<boolean>('navigator.onLine'))
  assert.equal(await page.locator('.offline-status').count(), 0)
  await page.getByRole('button', { name: 'Next chapter: Genesis 2' }).click()
  await page.getByRole('link', { name: 'Next chapter', exact: true }).click()
  await page.getByRole('heading', { name: 'Genesis 2', exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Saved resources' }).click()
  await page.getByLabel('Saved translation').waitFor()
  await page.getByRole('heading', { name: 'King James Version', exact: true }).waitFor()
  const results = await page.evaluate<string[]>(`Promise.all([
    fetch('/bible/chapter?book=john&chapter=3&translation=kjv').then(r => r.json()).then(c => c.verses[15]),
    fetch('/bible/reference?reference=John%203:16').then(r => r.json()).then(c => c.verses[15]),
    fetch('/search?q=only+begotten+son&translation=kjv').then(r => r.json()).then(d => d.groups[0].label)
  ])`)
  assert.include(results[0], 'only begotten Son')
  assert.equal(results[0], results[1])
  assert.equal(results[2], 'Bible · KJV')
  await page.getByRole('link', { name: 'Notebook', exact: true }).click()
  await page.getByRole('heading', { name: 'Notebook', exact: true }).waitFor()
  await page.evaluate("window.dispatchEvent(new Event('focus'))")
  assert.deepEqual(network, [])
  assert.lengthOf(checks, 1)

  const opened = await page.evaluate<number>('performance.timeOrigin')
  await page.getByRole('link', { name: 'Bible', exact: true }).click()
  await page.getByRole('heading', { name: 'Genesis 2', exact: true }).waitFor()
  await page.getByLabel('Translation', { exact: true }).selectOption('bsb')
  await page.waitForURL(/translation=bsb/)
  assert.equal(await page.getByLabel('Translation', { exact: true }).inputValue(), 'bsb')
  assert.equal(await page.evaluate('performance.timeOrigin'), opened)
  assert.lengthOf(network, 1)
  assert.include(network[0], 'translation=bsb')
  assert.equal(await page.locator('.offline-status').count(), 0)
}).timeout(40000)
