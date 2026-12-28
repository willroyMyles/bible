import { test } from '@japa/runner'
import pkg from '../../package.json' with { type: 'json' }

test('Home Screen launch offers a newer version without waiting for focus', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  await page.setViewportSize({ width: 1280, height: 800 })
  page.setDefaultTimeout(6000)
  await page.addInitScript("Object.defineProperty(navigator, 'standalone', { value: true })")
  const version = `${Number(pkg.version.split('.')[0]) + 1}.0.0`
  await page.route('**/version.json', (route) => route.fulfill({ json: { version } }))
  await page.goto('/bible')
  const prompt = page.locator('.update-toast')
  await prompt.getByText(`Update to v${version}?`).waitFor()
  await prompt.hover()
  const box = (await prompt.boundingBox())!
  assert.closeTo(box.x + box.width, 1280, 40)
  assert.closeTo(box.y + box.height, 800, 40)
})

test('opening an in-app page and restoring it from browser history check for updates', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  page.setDefaultTimeout(6000)
  async function check() {
    const response = await page.waitForResponse('**/version.json')
    await response.finished()
  }
  await Promise.all([check(), page.goto('/downloads')])
  const opened = await page.evaluate<number>('performance.timeOrigin')

  await Promise.all([check(), page.getByRole('link', { name: 'Settings', exact: true }).click()])
  assert.equal(await page.evaluate('performance.timeOrigin'), opened)

  const restored = check()
  await page.evaluate(
    "window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))"
  )
  await restored
})

test('Settings shows the current version in desktop and mobile navigation', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible')
  const settings = page.getByRole('link', { name: 'Settings', exact: true })
  const version = settings.getByText(`v${pkg.version}`, { exact: true })
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 })
    if (width === 320) await page.getByRole('button', { name: 'Expand navigation' }).click()
    await version.scrollIntoViewIfNeeded()
    const box = (await version.boundingBox())!
    const button = (await settings.boundingBox())!
    assert.isAtMost(box.x + box.width, Math.min(button.x + button.width, width))
    await page.locator('.app-sidebar__footer').screenshot({ path: `tmp/version-${width}.png` })
  }
})

test('only newer builds prompt, dismissal lasts for that version and update reloads the passage', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  page.setDefaultTimeout(6000)
  await page.setViewportSize({ width: 375, height: 812 })
  const path = '/bible?book=john&chapter=3'
  const prompt = page.locator('.update-toast')
  const request = () => page.waitForResponse('**/version.json')
  const initial = request()
  await page.goto(path)
  const response = await initial
  assert.deepEqual(await response.json(), { version: pkg.version })
  assert.equal(response.headers()['cache-control'], 'no-store')
  const opened = await page.evaluate<number>('performance.timeOrigin')
  let version = '0.0.0'
  await page.route('**/version.json', (route) => route.fulfill({ json: { version } }))
  async function check() {
    const checked = request()
    await page.evaluate("window.dispatchEvent(new Event('focus'))")
    const result = await checked
    await result.finished()
  }
  await check()
  assert.equal(await prompt.count(), 0)
  const [major, minor, patch] = pkg.version.split('.').map(Number)
  version = `${major}.${minor}.${patch + 1}`
  await check()
  await prompt.getByText(`Update to v${version}?`).waitFor()
  await prompt.hover()
  const box = (await prompt.boundingBox())!
  assert.isAtMost(box.x + box.width, 375)
  assert.closeTo(box.y + box.height, 812, 40)
  const background = () =>
    page.evaluate<string>(
      "getComputedStyle(document.querySelector('.update-toast')).backgroundColor"
    )
  const light = await background()
  await page.screenshot({ path: 'tmp/update-toast-light.png' })
  await page.evaluate(`(async () => {
    document.documentElement.dataset.theme = 'dark'
    document.documentElement.dataset.palette = 'nord'
    const toast = document.querySelector('.update-toast')
    await Promise.all(toast.getAnimations({ subtree: true }).map(animation => animation.finished))
  })()`)
  assert.notEqual(await background(), light)
  assert.isTrue(
    await page.evaluate<boolean>(`(() => {
    const style = selector => getComputedStyle(document.querySelector('.update-toast ' + selector))
    return ['.btn--primary', '.btn--ghost'].every(selector =>
      style(selector).borderRadius === '50%' && style(selector).height === style(selector).width
    ) && style('.btn--ghost').color === style('[data-title]').color &&
      style('.btn--ghost').backgroundColor === 'rgba(0, 0, 0, 0)' &&
      style('.btn--primary').backgroundColor !== style('.btn--primary').color
  })()`)
  )
  await page.screenshot({ path: 'tmp/update-toast-mobile.png' })
  await prompt.getByRole('button', { name: 'Dismiss update' }).click()
  await prompt.waitFor({ state: 'detached' })
  await check()
  assert.equal(await prompt.count(), 0)
  assert.equal(await page.evaluate('performance.timeOrigin'), opened)

  version = `${major}.${minor}.${patch + 2}`
  await check()
  await prompt.getByText(`Update to v${version}?`).waitFor()
  const navigation = page.waitForEvent('framenavigated')
  const release = Promise.withResolvers<void>()
  await page.route('**/version.json', async (route) => {
    await release.promise
    await route.fulfill({ json: { version } })
  })
  try {
    await prompt.getByRole('button', { name: 'Update now' }).click()
    await prompt.getByRole('progressbar', { name: 'Update progress' }).waitFor()
    assert.equal(await prompt.getByRole('button').count(), 0)
    await page.screenshot({ path: 'tmp/update-toast-checking.png' })
  } finally {
    release.resolve()
  }
  await navigation
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  await page.getByText(`Still on v${pkg.version}. Reload later to try again.`).waitFor()
  await check()
  assert.equal(await prompt.count(), 0)
  assert.notEqual(await page.evaluate('performance.timeOrigin'), opened)
  assert.isTrue(page.url().endsWith(path))
  version = `${major}.${minor}.${patch + 3}`
  await check()
  await prompt.getByText(`Update to v${version}?`).waitFor()
})

test('Ready offline checks on demand and can reopen a dismissed update', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/bible')
  page.setDefaultTimeout(10000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.evaluate(`(async () => {
    await navigator.serviceWorker.register('/offline-worker.js?bundles=kjv')
    await navigator.serviceWorker.ready
  })()`)
  const ready = page.getByRole('link', { name: 'Ready offline', exact: true })
  const check = page.getByRole('button', { name: 'Check for updates', exact: true })
  await ready.waitFor()
  const version = `${Number(pkg.version.split('.')[0]) + 1}.0.0`
  const prompt = page.locator('.update-toast')
  const footer = page.locator('.app-sidebar__footer')
  await footer.screenshot({ path: 'tmp/manual-update-desktop.png' })
  await page.getByRole('button', { name: 'Collapse navigation' }).click()
  await footer.screenshot({ path: 'tmp/manual-update-collapsed.png', animations: 'disabled' })
  await check.click()
  await page.getByText('You’re up to date.').waitFor()
  await page.route('**/version.json', (route) => route.fulfill({ json: { version } }))
  await check.click()
  await prompt.getByText(`Update to v${version}?`).waitFor()
  await prompt.getByRole('button', { name: 'Dismiss update' }).click()
  await prompt.waitFor({ state: 'detached' })

  await page.getByRole('button', { name: 'Reading settings' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('.offline-download').screenshot({ path: 'tmp/manual-update-settings.png' })
  const retry = dialog.getByRole('button', { name: 'Check for updates' })
  await page.route('**/version.json', (route) => route.fulfill({ status: 503 }), { times: 1 })
  await retry.click()
  await dialog.getByText(/Couldn’t check for updates/).waitFor()
  await retry.click()
  await dialog.waitFor({ state: 'detached' })
  await prompt.getByText(`Update to v${version}?`).waitFor()
  await prompt.getByRole('button', { name: 'Dismiss update' }).click()
  await prompt.waitFor({ state: 'detached' })

  await page.setViewportSize({ width: 320, height: 850 })
  await page.getByRole('button', { name: 'Expand navigation' }).click()
  await check.scrollIntoViewIfNeeded()
  await footer.screenshot({ path: 'tmp/manual-update-mobile.png', animations: 'disabled' })
  const link = (await ready.boundingBox())!
  const button = (await check.boundingBox())!
  assert.isAtLeast(button.x, link.x + link.width)
  assert.isAtMost(button.x + button.width, 320)
  assert.closeTo(button.y + button.height / 2, link.y + link.height / 2, 1)
  await page.context().setOffline(true)
  await page.locator('.app-sidebar__offline button:disabled').waitFor()
}).timeout(30000)

test('updates show offline file progress and keep the page open if the download is stale', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  page.setDefaultTimeout(10000)
  const version = `${Number(pkg.version.split('.')[0]) + 1}.0.0`
  await page.route('**/version.json', (route) => route.fulfill({ json: { version } }))
  await page.goto('/bible')
  const prompt = page.locator('.update-toast')
  await prompt.getByRole('button', { name: 'Update now' }).waitFor()
  const opened = await page.evaluate<number>('performance.timeOrigin')
  await page.evaluate(`(async () => {
    await navigator.serviceWorker.register('/offline-worker.js?bundles=kjv')
    await navigator.serviceWorker.ready
  })()`)
  await page.getByRole('link', { name: 'Ready offline', exact: true }).waitFor()

  // Hold two files apart so the real installer can report progress between them.
  const edition = Promise.withResolvers<void>()
  const library = Promise.withResolvers<void>()
  await page.context().route('**/assets/offline-bsb-*.bin', async (route) => {
    await edition.promise
    await route.continue()
  })
  await page.context().route('**/offline/library', async (route) => {
    await library.promise
    await route.continue()
  })
  try {
    await page.evaluate(
      "navigator.serviceWorker.register('/offline-worker.js?bundles=kjv,bsb,library').then(() => true)"
    )
    await prompt.getByRole('button', { name: 'Update now' }).click()
    await prompt.getByText('Updating offline files…').waitFor()
    edition.resolve()
    await prompt.getByText(/^\d+%$/).waitFor()
    const value = await prompt.getByRole('progressbar').getAttribute('aria-valuenow')
    assert.isAbove(Number(value), 0)
    assert.isBelow(Number(value), 100)
    await prompt.screenshot({ path: 'tmp/update-toast-progress.png' })
  } finally {
    edition.resolve()
    library.resolve()
  }
  await prompt.getByText('Offline files aren’t ready. Try again later.').waitFor()
  assert.equal(await page.evaluate('performance.timeOrigin'), opened)
  assert.isTrue(await prompt.getByRole('button', { name: 'Update now' }).isEnabled())
}).timeout(30000)

test('upgrades reuse verified static files and revalidate the saved atlas and library', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/downloads')
  const unchanged = ['/timeline-valley.jpg', '/apple-touch-icon.png', '/atlas-3d/atlas.js']
  const catalogs = ['/offline/atlas', '/offline/library']
  // Seed an older build, including downloads that predate the ETag header.
  await page.evaluate(`(async () => {
    const cache = await caches.open('bible-offline-previous-kjv,atlas,library')
    for (const path of ${JSON.stringify([...unchanged, ...catalogs])}) {
      const response = await fetch(path)
      const headers = new Headers(response.headers)
      headers.delete('ETag')
      await cache.put(path, new Response(response.body, { headers }))
    }
    await cache.put('/palettes.css', new Response('old stylesheet'))
  })()`)

  const requests: [string, number][] = []
  page.context().on('response', (response) => {
    const path = new URL(response.url()).pathname
    if (unchanged.includes(path) || catalogs.includes(path) || path === '/palettes.css')
      requests.push([path, response.status()])
  })
  await page.evaluate(`(async () => {
    await navigator.serviceWorker.register('/offline-worker.js?bundles=kjv,atlas,library')
    await navigator.serviceWorker.ready
  })()`)
  await page.getByRole('link', { name: 'Ready offline', exact: true }).waitFor({ timeout: 20000 })
  assert.deepEqual(requests.sort(), [
    ['/offline/atlas', 304],
    ['/offline/library', 304],
    ['/palettes.css', 200],
  ])
  assert.isFalse(await page.evaluate("caches.has('bible-offline-previous-kjv,atlas,library')"))
  const stylesheet = await page.evaluate("caches.match('/palettes.css').then(r => r.text())")
  const current = await page.request.get('/palettes.css')
  assert.equal(stylesheet, await current.text())
  const changed = await page.request.get('/offline/library', {
    headers: { 'If-None-Match': '"old-library"' },
  })
  assert.equal(changed.status(), 200)
  assert.equal(changed.headers().etag, '"' + changed.headers()['x-offline-hash'] + '"')
  await page.context().setOffline(true)
  await page.goto('/bible')
  await page
    .getByRole('link', { name: 'Settings', exact: true })
    .getByText(`v${pkg.version}`, { exact: true })
    .waitFor()
}).timeout(30000)
