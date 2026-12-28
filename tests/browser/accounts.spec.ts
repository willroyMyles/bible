import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { randomUUID } from 'node:crypto'
import { digest } from '#services/accounts'

const password = 'x'

test('account journey: signup, profile, validation, password, logout, recovery, and persistent login', async ({
  browserContext,
  assert,
  cleanup,
}) => {
  const email = `browser-account-${randomUUID()}@example.com`
  const keys = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].map((ip) => digest(`ip:${ip}`))
  const attempts = await db.from('account_attempts').whereIn('key', keys)
  await db.from('account_attempts').whereIn('key', keys).delete()
  cleanup(async () => {
    const user = await db.from('users').where('email', email).first()
    if (user) {
      await db.from('account_sessions').where('user_id', user.id).delete()
      await db.from('users').where('id', user.id).delete()
    }
    await db
      .from('account_attempts')
      .whereIn('key', [...keys, digest(`email:${email}`)])
      .delete()
    if (attempts.length) await db.table('account_attempts').insert(attempts)
  })
  const page = await browserContext.visit('/signup')
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByLabel('Name', { exact: true }).fill('Browser Reader')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByLabel('Confirm password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Show password', exact: true }).click()
  assert.equal(await page.getByLabel('Password', { exact: true }).getAttribute('type'), 'text')
  await page.screenshot({ path: 'tmp/accounts-signup-desktop.png' })
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await page.getByRole('heading', { name: 'Keep a way back in.' }).waitFor()
  const recoveryCode = (await page.getByLabel('Your recovery code').textContent())!
  assert.match(recoveryCode, /^[a-f0-9-]{44}$/)
  await page.getByLabel('I have saved my recovery code').check()
  await page.getByRole('link', { name: 'Continue to account' }).click()
  await page.getByRole('heading', { name: 'Your account', exact: true }).waitFor()
  await page.goto('/downloads')
  await page.getByRole('button', { name: 'Download selection' }).click()
  await page.getByRole('link', { name: 'Ready offline', exact: true }).waitFor({ timeout: 20000 })
  // Downloaded documents stay anonymous. The online session still supports manual sync.
  await page.goto('/study-notes?tab=backup')
  assert.isNull(
    await page.evaluate(
      "JSON.parse(document.querySelector('script[data-page]').textContent).props.account"
    )
  )
  await page.getByRole('button', { name: 'Sign out', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Preview sync' }).click()
  await page.getByText(/No saved copy/).waitFor()
  await page.getByRole('button', { name: 'Merge and sync' }).click()
  await page.getByText(/Study synced with/).waitFor()
  await page.getByRole('button', { name: 'Preview sync' }).click()
  await page.getByRole('button', { name: 'Remove account copy' }).waitFor()
  await page.getByRole('button', { name: 'Merge and sync' }).click()
  await page.getByText(/Study synced with/).waitFor()
  await page.goto('/settings/account')
  const profile = page.getByRole('region', { name: 'Your account', exact: true })
  await profile.getByLabel('Name', { exact: true }).fill('Updated Reader')
  await profile.getByLabel('Current password', { exact: true }).fill('incorrect password')
  await profile.getByRole('button', { name: 'Save account details' }).click()
  await profile.getByText('Your current password is incorrect.').waitFor()
  await profile.getByLabel('Current password', { exact: true }).fill(password)
  await profile.getByRole('button', { name: 'Save account details' }).click()
  await page.getByText('Account details saved.', { exact: true }).waitFor()
  assert.equal(await profile.getByLabel('Name', { exact: true }).inputValue(), 'Updated Reader')
  const passwordSection = page.getByRole('region', { name: 'Change password', exact: true })
  const nextPassword = 'a'.repeat(200)
  await passwordSection.getByLabel('Current password', { exact: true }).fill(password)
  await passwordSection.getByLabel('New password', { exact: true }).fill(nextPassword)
  await passwordSection.getByLabel('Confirm new password', { exact: true }).fill(nextPassword)
  await passwordSection.getByRole('button', { name: 'Change password', exact: true }).click()
  await page
    .getByText('Password changed. Other sessions have been signed out.', { exact: true })
    .waitFor()
  await page.reload()
  await page.getByRole('heading', { name: 'Your account', exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/accounts-settings-desktop.png', fullPage: true })
  const nav = page.getByRole('navigation', { name: 'Main navigation', exact: true })
  await nav.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await page.getByRole('heading', { name: 'Reset your password' }).waitFor()
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Recovery code', { exact: true }).fill(recoveryCode)
  await page.getByLabel('New password', { exact: true }).fill(password)
  await page.getByLabel('Confirm password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Reset password', exact: true }).click()
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('incorrect password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByText('The email or password is incorrect.').waitFor()
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.waitForURL(/dashboard$/)
  await nav.getByRole('link', { name: 'Account', exact: true }).waitFor()
  await nav.getByRole('link', { name: 'Settings', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Settings', exact: true })
    .getByRole('link', { name: 'Account & backup', exact: true })
    .click()
  await page.getByRole('heading', { name: 'Your account', exact: true }).waitFor()
  const recovery = page.getByRole('region', { name: 'Account recovery' })
  await recovery.getByLabel('Current password', { exact: true }).fill(password)
  await recovery.getByRole('button', { name: 'Generate recovery code' }).click()
  await page.getByRole('heading', { name: 'Keep a way back in.' }).waitFor()
  assert.notEqual(await page.getByLabel('Your recovery code').textContent(), recoveryCode)
  await page.getByLabel('I have saved my recovery code').check()
  await page.getByRole('link', { name: 'Continue to account' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.isTrue(await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'))
  await page.getByRole('heading', { name: 'Your account', exact: true }).waitFor()
  await page.screenshot({ path: 'tmp/accounts-settings-mobile.png', fullPage: true })
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await page.screenshot({ path: 'tmp/accounts-settings-dark.png', fullPage: true })
  assert.deepEqual(errors, [])
}).timeout(90000)

test('Settings is pinned to the sidebar bottom; collapsed and mobile navigation and login fit', async ({
  browserContext,
  assert,
}) => {
  const page = await browserContext.visit('/reference')
  await page.setViewportSize({ width: 1440, height: 900 })
  const nav = page.getByRole('navigation', { name: 'Main navigation', exact: true })
  const settings = nav.getByRole('link', { name: 'Settings', exact: true })
  const box = (await settings.boundingBox())!
  const sidebar = (await nav.boundingBox())!
  assert.isAtMost(Math.abs(box.y + box.height - (sidebar.y + sidebar.height - 28)), 2)
  assert.isAbove(
    box.y,
    (await nav.getByRole('link', { name: 'Devotionals', exact: true }).boundingBox())!.y + 100
  )
  await page.screenshot({ path: 'tmp/accounts-sidebar-desktop.png' })
  await page.getByRole('button', { name: 'Collapse navigation' }).click()
  assert.isTrue(await settings.isVisible())
  await settings.click()
  await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Expand navigation' }).click()
  await nav.getByRole('link', { name: 'Sign in', exact: true }).click()
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    assert.isTrue(
      await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth')
    )
  }
  await page.screenshot({ path: 'tmp/accounts-login-mobile.png', fullPage: true })
  await page.getByRole('link', { name: 'Continue reading without an account' }).click()
  await page.locator('#chapter-title').waitFor()
  await page.getByRole('button', { name: 'Expand navigation', exact: true }).click()
  await settings.scrollIntoViewIfNeeded()
  assert.isTrue(await settings.isVisible())
  assert.isTrue(await page.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'))
}).timeout(60000)

test('shared device mode keeps the owner notebook out of the signed-out workspace', async ({
  browserContext,
  assert,
}) => {
  const email = 'shared-' + randomUUID() + '@example.com'
  const page = await browserContext.visit('/signup')
  await page.getByLabel('Name', { exact: true }).fill('Shared Reader')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByLabel('Confirm password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await page.getByLabel('I have saved my recovery code').check()
  await page.getByRole('link', { name: 'Continue to account' }).click()
  const mode = page.getByLabel('Shared device mode', { exact: true })
  await mode.waitFor()
  await Promise.all([page.waitForEvent('load'), mode.check()])
  assert.isTrue(await mode.isChecked())
  await page.getByRole('button', { name: 'Global notebook', exact: true }).click()
  await page.getByRole('button', { name: 'New note' }).click()
  await page.getByLabel('Note title', { exact: true }).fill('Owner-only note')
  await page.getByText('Saved', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Close global notebook' }).click()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name: 'Sign out' })
    .click()
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor()
  await page.goto('/study-notes?tab=pages')
  await page.getByText(/Saved in this browser · Export/).waitFor()
  assert.equal(await page.getByText('Owner-only note').count(), 0)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('heading', { name: 'Study dashboard' }).waitFor()
  await page.goto('/study-notes?tab=pages')
  await page.getByText('Owner-only note').first().waitFor()
}).timeout(60000)
