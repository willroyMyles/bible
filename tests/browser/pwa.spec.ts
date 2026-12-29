import { test } from '@japa/runner'

test('the launch icon stays visible until the reader has restored the passage', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  page.setDefaultTimeout(8000)
  await page.setViewportSize({ width: 390, height: 844 })
  const scripts = Promise.withResolvers<void>()
  const passage = Promise.withResolvers<void>()
  await page.route('**/assets/app-*.js', async (route) => {
    await scripts.promise
    await route.continue()
  })
  await page.route('**/bible?*', async (route) => {
    await passage.promise
    await route.continue()
  })
  try {
    await page.goto('/bible', { waitUntil: 'commit' })
    const loading = page.getByRole('status', { name: 'Loading Bible' })
    await loading.waitFor()
    const icon = page.locator('link[rel=apple-touch-icon]')
    assert.equal(await icon.getAttribute('sizes'), '180x180')
    const png = await page.request.get('/apple-touch-icon.png')
    assert.equal(png.headers()['content-type'], 'image/png')
    const bytes = await png.body()
    assert.equal(
      await icon.getAttribute('href'),
      `data:image/png;base64,${bytes.toString('base64')}`
    )
    const animation = () =>
      page.evaluate<string>(
        "getComputedStyle(document.querySelector('.app-launch'), '::after').animationName"
      )
    assert.equal(await animation(), 'launch-spin')
    await page.screenshot({ path: 'tmp/reader-launch.png' })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.equal(await animation(), 'none')
    scripts.resolve()
    await page.locator('#app .app-launch').waitFor()
    assert.isTrue(await loading.isVisible())
    passage.resolve()
    await page.getByRole('heading', { name: 'Genesis 1', exact: true }).waitFor()
    await loading.waitFor({ state: 'hidden' })
  } finally {
    scripts.resolve()
    passage.resolve()
  }
})

test('tablet navigation explains why downloads need a secure connection', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.addInitScript("Object.defineProperty(window, 'isSecureContext', { value: false })")
  await page.goto('/bible')
  await page.getByRole('button', { name: 'Expand navigation' }).click()
  await page.getByRole('link', { name: 'Offline downloads', exact: true }).click()
  await page.getByRole('heading', { name: 'Offline downloads require HTTPS' }).waitFor()
  assert.equal(await page.locator('.downloads-install').count(), 0)
  assert.equal(await page.getByRole('button', { name: /Download everything/ }).count(), 0)
})

test('Home Screen launch resumes reading and keeps the app, icons and shortcuts offline', async ({
  browserContext,
  assert,
}) => {
  const first = await browserContext.visit('/bible?book=john&chapter=3')
  await first.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  const session = await first.context().newCDPSession(first)
  const touchIcon = await first.locator('link[rel=apple-touch-icon]').getAttribute('href')
  const manifest = await session.send('Page.getAppManifest')
  assert.deepEqual(manifest.errors, [])
  assert.equal(manifest.manifest.startUrl, new URL('/bible', first.url()).href)
  assert.equal(JSON.parse(manifest.data!).display, 'standalone')
  assert.equal(manifest.manifest.scope, new URL('/', first.url()).href)
  await first.getByRole('link', { name: 'Offline downloads', exact: true }).click()
  await first.getByLabel('Names & devotionals').check()
  await first.getByRole('button', { name: 'Download selection' }).click()
  await first.getByRole('link', { name: 'Ready offline', exact: true }).waitFor({ timeout: 20000 })
  await first.getByRole('link', { name: 'Ready offline', exact: true }).click()
  await first.getByRole('button', { name: 'Test offline launch' }).click()
  await first.getByText(/saved start page without using the network/).waitFor()
  await first.context().setOffline(true)
  await first.close()

  const page = await browserContext.newPage()
  page.setDefaultTimeout(8000)
  const launch = await page.goto(manifest.manifest.startUrl!)
  assert.isTrue(launch?.fromServiceWorker())
  assert.equal(await page.locator('link[rel=apple-touch-icon]').getAttribute('href'), touchIcon)
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor()
  assert.equal(
    await page.locator('link[rel="manifest"]').getAttribute('href'),
    '/manifest.webmanifest'
  )
  const icons = await page.evaluate<string[]>(`(async () => {
    const app = await (await fetch(document.querySelector('link[rel=manifest]').href)).json()
    const icons = [...app.icons, ...document.querySelectorAll('link[rel=apple-touch-icon]')]
    return Promise.all(icons.map(async icon => {
      const img = new Image()
      img.src = icon.src || icon.href
      await img.decode()
      return img.naturalWidth + 'x' + img.naturalHeight
    }))
  })()`)
  assert.deepEqual(icons, ['192x192', '512x512', '512x512', '180x180'])
  const opened = await page.evaluate<number>('performance.timeOrigin')
  await page.getByRole('link', { name: 'Ready offline', exact: true }).click()
  await page.getByRole('heading', { name: 'Offline downloads', exact: true }).waitFor()
  assert.equal(await page.evaluate('performance.timeOrigin'), opened)
  assert.equal(await page.locator('.downloads-install').count(), 0)
  for (const shortcut of manifest.manifest.shortcuts ?? []) {
    await page.goto(shortcut.url)
    await page.getByRole('heading', { name: shortcut.name, exact: true }).waitFor()
  }
}).timeout(60000)

const offerInstall = `window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', {cancelable: true}), {
  async prompt() { window.dispatchEvent(new Event('appinstalled')) }
}))`

test('the reader offers installation at the top only when the browser allows it', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  page.setDefaultTimeout(6000)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/bible')
  await page.getByRole('heading', { name: 'Genesis 1', exact: true }).waitFor()
  const prompt = page.locator('.install-toast')
  assert.equal(await prompt.count(), 0)
  assert.isFalse(await page.evaluate<boolean>(offerInstall))
  await prompt.getByText('Install Bible?').waitFor()
  await prompt.hover()
  const box = (await prompt.boundingBox())!
  assert.isAtLeast(box.y, 0)
  assert.isBelow(box.y, 50)
  assert.closeTo(box.x + box.width / 2, 375 / 2, 1)
  assert.isAtMost(box.width, 375)
  await page.screenshot({ path: 'tmp/install-toast.png' })
  await prompt.getByRole('button', { name: 'Install', exact: true }).click()
  await prompt.waitFor({ state: 'detached' })
  // Once installed, the app must ignore any subsequent install events.
  assert.isTrue(await page.evaluate<boolean>(offerInstall))
})

test('dismissing the popup keeps the install offer available in Offline downloads', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/')
  page.setDefaultTimeout(6000)
  await page.getByRole('link', { name: 'Offline downloads', exact: true }).waitFor()
  await page.evaluate(offerInstall)
  const prompt = page.locator('.install-toast')
  await prompt.getByRole('button', { name: 'Not now' }).click()
  await prompt.waitFor({ state: 'detached' })
  await page.reload()
  await page.getByRole('link', { name: 'Offline downloads', exact: true }).waitFor()
  await page.evaluate(offerInstall)
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await page.getByRole('link', { name: 'Offline downloads', exact: true }).waitFor()
  assert.equal(await prompt.count(), 0)
  await page.getByRole('link', { name: 'Offline downloads', exact: true }).click()
  await page.getByRole('button', { name: 'Install Bible', exact: true }).click()
  await page.locator('.downloads-install').waitFor({ state: 'detached' })
  await page.getByRole('link', { name: 'Offline downloads', exact: true }).waitFor()
  assert.isTrue(await page.getByRole('button', { name: /Download everything/ }).isEnabled())
})

test('mobile Home Screen guidance is shown only in the browser', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.newPage()
  await page.setViewportSize({ width: 375, height: 812 })
  await page.addInitScript(
    `Object.defineProperty(navigator, 'standalone', {value: location.search === '?installed'})`
  )
  await page.goto('/downloads')
  await page.getByText(/In Safari, tap Share/).waitFor()
  assert.isTrue(await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'))
  await page.goto('/downloads?installed')
  await page.getByRole('button', { name: /Download everything/ }).waitFor()
  assert.equal(await page.locator('.downloads-install').count(), 0)
})
