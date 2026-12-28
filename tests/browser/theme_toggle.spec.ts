import { test } from '@japa/runner'

test('the header switches the displayed theme on the first click and remembers both choices', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/dashboard')
  const dark = page.getByRole('button', { name: 'Switch to dark theme' })
  const light = page.getByRole('button', { name: 'Switch to light theme' })
  const background = () => page.evaluate<string>('getComputedStyle(document.body).backgroundColor')
  await dark.waitFor()
  const initial = await background()

  // Simulate the document changing theme while the header is already mounted.
  await page.evaluate("document.documentElement.dataset.theme = 'dark'")
  assert.notEqual(await background(), initial)
  await light.waitFor({ timeout: 2000 })
  await light.click()
  assert.equal(await background(), initial)
  await dark.click()
  await page.reload()
  await light.waitFor()
  assert.notEqual(await background(), initial)
  await page.setViewportSize({ width: 390, height: 844 })
  await light.press('Enter')
  await page.reload()
  await dark.waitFor()
  assert.equal(await background(), initial)
})

test('open app tabs follow the same theme without a reload', async ({ browserContext }) => {
  const dashboard = await browserContext.visit('/dashboard')
  const reader = await browserContext.visit('/bible')
  await reader.getByRole('button', { name: 'Switch to dark theme' }).waitFor()
  await dashboard.getByRole('button', { name: 'Switch to dark theme' }).click()
  await reader.getByRole('button', { name: 'Switch to light theme' }).click({ timeout: 3000 })
  await dashboard.getByRole('button', { name: 'Switch to dark theme' }).waitFor({ timeout: 3000 })
})

test('a stale cookie cannot undo the header choice on focus, reload or in the atlas', async ({
  browserContext,
  assert,
}) => {
  await browserContext.addInitScript(`
    Object.defineProperty(document, 'cookie', { get: () => 'app_theme=light', set: () => {} })
  `)
  const page = await browserContext.visit('/bible')
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await page.evaluate("window.dispatchEvent(new Event('focus'))")
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  await page.reload()
  await page.getByRole('button', { name: 'Switch to light theme' }).waitFor({ timeout: 3000 })
  await page.goto('/atlas-3d/')
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
})

test('dark mode survives refocusing the page when browser storage is unavailable', async ({
  browserContext,
  assert,
}) => {
  await browserContext.addInitScript(`
    Object.defineProperty(document, 'cookie', { get: () => '', set: () => {} })
    Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('Blocked') } })
  `)
  for (const path of ['/dashboard', '/atlas-3d/']) {
    const page = await browserContext.visit(path)
    await page.getByRole('button', { name: 'Switch to dark theme' }).click()
    await page.evaluate("window.dispatchEvent(new Event('focus'))")
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  }
})

test('appearance saves the palette independently and follows system changes until overridden', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/settings')
  const radio = (name: string) => page.getByRole('radio', { name, exact: true })
  const background = () => page.evaluate<string>('getComputedStyle(document.body).backgroundColor')
  const colors = new Set<string>()
  for (const mode of ['Light', 'Dark']) {
    await radio(mode).check()
    for (const name of ['Classic', 'Schema', 'Nord', 'Tokyo Night', 'Catppuccin', 'Pappayrus']) {
      await radio(name).check()
      colors.add(await background())
    }
  }
  assert.equal(colors.size, 12)
  await page.emulateMedia({ colorScheme: 'light' })
  await radio('System').check()
  await page.reload()
  assert.isTrue(await radio('Pappayrus').isChecked())
  assert.isTrue(await radio('System').isChecked())
  const light = await background()
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  assert.isTrue(await radio('Light').isChecked())
  assert.isTrue(await radio('Pappayrus').isChecked())
  assert.equal(await background(), light)
})

test('the mobile reading settings and app settings share a palette across tabs', async ({
  browserContext,
  assert,
}) => {
  const settings = await browserContext.visit('/settings')
  await settings.getByRole('radio', { name: 'Classic', checked: true }).waitFor()
  const reader = await browserContext.visit('/bible')
  await reader.setViewportSize({ width: 390, height: 844 })
  await reader.getByRole('button', { name: 'Reading settings', exact: true }).click()
  await reader.getByRole('radio', { name: 'Pappayrus' }).check()
  await settings.getByRole('radio', { name: 'Pappayrus', checked: true }).waitFor({ timeout: 3000 })
  assert.isTrue(
    await reader.evaluate<boolean>(
      "document.querySelector('.reader-settings-modal__body').scrollWidth <= document.querySelector('.reader-settings-modal__body').clientWidth"
    )
  )
  await reader.keyboard.press('Escape')
  await reader.reload()
  await reader.locator('.study-reading').waitFor()
  assert.equal(
    await reader.evaluate<string>(
      "getComputedStyle(document.querySelector('.study-reading')).backgroundColor"
    ),
    'rgb(252, 242, 217)'
  )
})
