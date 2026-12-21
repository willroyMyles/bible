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

test('the header keeps the selected theme when the browser ignores cookie writes', async ({
  browserContext,
  assert,
}) => {
  await browserContext.addInitScript(`
    Object.defineProperty(document, 'cookie', { get: () => '', set: () => {} })
  `)
  const page = await browserContext.visit('/bible')
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await page.evaluate("window.dispatchEvent(new Event('focus'))")
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  await page.reload()
  await page.getByRole('button', { name: 'Switch to light theme' }).click({ timeout: 3000 })
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
})
