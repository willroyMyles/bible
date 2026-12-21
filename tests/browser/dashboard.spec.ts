import { test } from '@japa/runner'
import type { ActivityData } from '../../shared/study_activity.js'
import { translations } from '../../shared/reader_study.js'

const readActivity = `new Promise((resolve, reject) => {
  const request = indexedDB.open('bible-activity', 1);
  request.onsuccess = () => {
    const db = request.result;
    const get = db.transaction('activity').objectStore('activity').get('data');
    get.onsuccess = () => { db.close(); resolve(get.result) };
    get.onerror = () => reject(get.error);
  };
  request.onerror = () => reject(request.error);
})`
const total = (data: ActivityData, event: string) =>
  Object.values(data.days).reduce((n, d) => n + (d.counts[event as keyof typeof d.counts] ?? 0), 0)

test('dashboard follows real reading and annotation saves, persists counters, exports all sections and fits mobile', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible?book=john&chapter=3')
  await page
    .getByRole('navigation', { name: 'Chapter navigation', exact: true })
    .getByRole('button', { name: 'Mark as read', exact: true })
    .click()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Annotate John 3:16', exact: true }).click()
  await page.getByLabel('Verse note', { exact: true }).fill('A reflection on love and giving.')
  await page.getByRole('button', { name: 'Save annotation', exact: true }).click()
  await page.getByText('Study saved in this browser', { exact: true }).waitFor()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Dashboard', exact: true })
    .click()
  await page.getByRole('heading', { name: 'Study dashboard', exact: true }).waitFor()
  await page.getByRole('button', { name: 'CSV report', exact: true }).waitFor({ state: 'visible' })
  await page.waitForFunction(
    `document.querySelector('.dashboard-export button') && !document.querySelector('.dashboard-export button').disabled`
  )
  assert.include(await page.getByRole('region', { name: 'At a glance' }).textContent(), '1')
  assert.include(
    await page.getByRole('link', { name: 'Continue reading' }).getAttribute('href'),
    'book=john'
  )
  await page.getByRole('button', { name: 'Reading', exact: true }).click()
  await page.getByLabel('Find a book').fill('John')
  const row = page
    .getByRole('row')
    .filter({ has: page.getByRole('link', { name: 'John', exact: true }) })
  assert.include(await row.textContent(), '1 / 21')
  assert.include(await row.textContent(), '36 / 879')
  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  assert.equal(
    await page
      .locator('dl > div')
      .filter({ has: page.getByText('Notes', { exact: true }) })
      .locator('dd')
      .textContent(),
    '1'
  )
  await page.getByRole('button', { name: 'Activity', exact: true }).click()
  assert.equal(
    await page
      .locator('dl > div')
      .filter({ has: page.getByText('Annotations created', { exact: true }) })
      .locator('dd')
      .textContent(),
    '1'
  )
  assert.equal(
    await page
      .locator('dl > div')
      .filter({ has: page.getByText('Verses marked read', { exact: true }) })
      .locator('dd')
      .textContent(),
    '36'
  )
  await page.getByLabel('Activity period').selectOption('7')
  assert.equal(await page.locator('.dashboard-chart-day').count(), 7)
  const activity = await page.evaluate<ActivityData>(readActivity)
  assert.equal(total(activity, 'chapterVisits'), 1)
  assert.equal(total(activity, 'annotationsCreated'), 1)
  assert.equal(total(activity, 'versesMarked'), 36)
  await page.reload()
  await page.waitForFunction(
    `document.querySelector('.dashboard-export button') && !document.querySelector('.dashboard-export button').disabled`
  )
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON report', exact: true }).click()
  const file = await download
  const stream = await file.createReadStream()
  let content = ''
  for await (const chunk of stream!) content += chunk.toString()
  const report = JSON.parse(content)
  assert.equal(report.schema, 1)
  assert.lengthOf(report.books, 66)
  assert.lengthOf(report.translations, translations.length)
  assert.isTrue(report.groups.some((g: { title: string }) => g.title === 'Names library'))
  assert.isTrue(report.groups.some((g: { title: string }) => g.title === 'Recorded activity'))
  assert.notInclude(content, 'A reflection on love and giving.')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/dashboard-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  for (const view of ['Overview', 'Reading', 'Notebook', 'Activity', 'Library']) {
    await page.getByRole('button', { name: view, exact: true }).click()
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= window.innerWidth'),
      view
    )
  }
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.screenshot({ path: 'tmp/dashboard-mobile.png', fullPage: true })
  await page.evaluate(`document.documentElement.dataset.theme = 'dark'`)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'tmp/dashboard-dark.png', fullPage: true })
})

test('activity clock stops after idle and blur, survives concurrent tabs and excludes invalid searches', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  await page.clock.install()
  await page.goto('/dashboard')
  await page.waitForFunction(
    `document.querySelector('.dashboard-export button') && !document.querySelector('.dashboard-export button').disabled`
  )
  await page.evaluate(`window.dispatchEvent(new Event('focus'))`)
  const before = await page.evaluate<ActivityData>(readActivity)
  await page.clock.runFor(120000)
  const idle = await page.evaluate<ActivityData>(readActivity)
  const elapsed = total(idle, 'seconds') - total(before, 'seconds')
  assert.isAtMost(elapsed, 60.5)
  assert.isAtLeast(elapsed, 59)
  await page.evaluate(`window.dispatchEvent(new Event('keydown'))`)
  await page.clock.runFor(10000)
  const resumed = await page.evaluate<ActivityData>(readActivity)
  assert.isAtLeast(total(resumed, 'seconds') - total(idle, 'seconds'), 9.9)
  await page.evaluate(`window.dispatchEvent(new Event('blur'))`)
  const atBlur = await page.evaluate<ActivityData>(readActivity)
  await page.clock.runFor(30000)
  const blurred = await page.evaluate<ActivityData>(readActivity)
  assert.equal(total(blurred, 'seconds'), total(atBlur, 'seconds'))
  const second = await browserContext.newPage()
  await second.goto('/dashboard')
  await second.waitForFunction(
    `document.querySelector('.dashboard-export button') && !document.querySelector('.dashboard-export button').disabled`
  )
  const combined = await second.evaluate<ActivityData>(readActivity)
  assert.equal(total(combined, 'views'), 2)
  assert.equal(total(combined, 'sessions'), 1)
  await second.goto('/atlas?search=zzznomatchzzz')
  await second.getByRole('heading', { name: 'Study atlas', exact: true }).waitFor()
  await second.goto('/cross-references?verse=invalid')
  await second.getByRole('heading', { name: 'Cross References', exact: true }).waitFor()
  await second.goto('/dashboard')
  await second.waitForFunction(
    `document.querySelector('.dashboard-export button') && !document.querySelector('.dashboard-export button').disabled`
  )
  const searched = await second.evaluate<ActivityData>(readActivity)
  assert.equal(total(searched, 'searches'), 1)
  assert.equal(total(searched, 'emptySearches'), 1)
})

test('unavailable browser storage shows unknown personal metrics but leaves the library usable', async ({
  browserContext,
  assert,
}) => {
  await browserContext.addInitScript(
    `Object.defineProperty(window, 'indexedDB', { get() { throw new Error('Storage disabled') } })`
  )
  const page = await browserContext.visit('/dashboard')
  await page
    .getByText(
      'Some personal metrics are unavailable. Library counts are still accessible below.',
      { exact: true }
    )
    .waitFor()
  assert.isTrue(await page.getByRole('button', { name: 'CSV report', exact: true }).isDisabled())
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await page.getByRole('heading', { name: 'Scripture library', exact: true }).waitFor()
  assert.equal(
    await page
      .locator('dl > div')
      .filter({ has: page.getByText('KJV verses', { exact: true }) })
      .locator('dd')
      .textContent(),
    '31,102'
  )
})
