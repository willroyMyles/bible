import { emptyStudy } from '../../shared/reader_study.js'
import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import hash from '@adonisjs/core/services/hash'
import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { randomUUID } from 'node:crypto'
import {
  accountCookie,
  allowAccountAttempt,
  digest,
  recoveryCode,
  recoveryDigest,
  safeReturnTo,
} from '#services/accounts'
import type { HttpContext } from '@adonisjs/core/http'

const baseUrl = () => `http://${env.get('HOST')}:${env.get('PORT')}`
const password = 'x'
function client() {
  const cookies = new Map<string, string>()
  async function request(
    path: string,
    method = 'GET',
    data?: Record<string, unknown>,
    csrf = true
  ) {
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'X-Inertia': 'true',
      'X-Inertia-Version': String(app.config.get('inertia.assetsVersion') ?? '1'),
      'Cookie': [...cookies].map(([key, value]) => `${key}=${value}`).join('; '),
      'Referer': baseUrl() + '/login',
    }
    if (csrf && cookies.has('XSRF-TOKEN'))
      headers['X-XSRF-TOKEN'] = decodeURIComponent(cookies.get('XSRF-TOKEN')!)
    const response = await fetch(baseUrl() + path, {
      method,
      headers,
      body: data ? JSON.stringify(data) : undefined,
      redirect: 'manual',
    })
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';')
      const pos = pair.indexOf('=')
      cookies.set(pair.slice(0, pos), pair.slice(pos + 1))
    }
    return response
  }
  return { cookies, request }
}

test.group('Accounts', (group) => {
  const emails: string[] = []
  group.each.setup(async () => {
    const keys = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].map((ip) => digest(`ip:${ip}`))
    const attempts = await db.from('account_attempts').whereIn('key', keys)
    await db.from('account_attempts').whereIn('key', keys).delete()
    return async () => {
      const users = await db.from('users').whereIn('email', emails).select('id')
      if (users.length) {
        const ids = users.map((user) => user.id)
        await db.from('account_sessions').whereIn('user_id', ids).delete()
        await db.from('users').whereIn('id', ids).delete()
      }
      await db
        .from('account_attempts')
        .whereIn('key', [...keys, ...emails.map((email) => digest(`email:${email}`))])
        .delete()
      if (attempts.length) await db.table('account_attempts').insert(attempts)
    }
  })
  function newAddress() {
    const value = `account-test-${randomUUID()}@example.com`
    emails.push(value)
    return value
  }
  async function signup(c: ReturnType<typeof client>, address = newAddress()) {
    await c.request('/signup')
    const result = await c.request('/signup', 'POST', {
      name: 'Test Reader',
      email: address,
      password,
      password_confirmation: password,
    })
    if (result.status !== 302)
      throw new Error(`Signup failed: ${result.status} ${await result.text()}`)
    return address
  }

  test('visitors and ordinary accounts cannot refresh shared libraries', async ({ assert }) => {
    const visitor = client()
    await visitor.request('/login')
    for (const account of [false, true]) {
      if (account) await signup(visitor)
      for (const url of ['/names/sync', '/settings/devotionals/sync']) {
        const result = await visitor.request(url, 'POST', { mode: 'invalid' })
        assert.equal(result.status, 403)
      }
    }
  })
  test('account study copies require a matching owner and current revision', async ({ assert }) => {
    const first = client()
    const second = client()
    const endpoint = '/account/study-copy'
    async function expectStatus(request: Promise<Response>, status: number) {
      const response = await request
      assert.equal(response.status, status)
    }
    await expectStatus(first.request(endpoint), 302)
    await signup(first)
    await signup(second)
    const owner = await first.request(endpoint)
    const { userId } = (await owner.json()) as { userId: number }
    const input = { userId, revision: null, payload: JSON.stringify(emptyStudy()) }
    await expectStatus(second.request(endpoint, 'POST', input), 409)
    await expectStatus(first.request(endpoint, 'POST', { ...input, payload: '{}' }), 400)
    const created = await first.request(endpoint, 'POST', input)
    assert.equal(created.status, 200)
    const { revision } = (await created.json()) as { revision: string }
    await expectStatus(first.request(endpoint, 'POST', input), 409)
    const largeStudy = {
      ...emptyStudy(),
      notebook: Array.from({ length: 12 }, (_, i) => ({
        id: String(i),
        title: 'Study',
        text: 'a'.repeat(99000),
        tags: [],
        color: '',
        source: { title: 'Home', href: '/' },
        updatedAt: new Date().toISOString(),
      })),
    }
    const saved = await first.request(endpoint, 'POST', {
      ...input,
      revision,
      payload: JSON.stringify(largeStudy),
    })
    assert.equal(saved.status, 200)
    const next = (await saved.json()) as { revision: string }
    await expectStatus(first.request(endpoint, 'POST', { ...input, revision }), 409)
    await expectStatus(first.request(endpoint, 'DELETE', { userId, revision }), 409)
    const other = await second.request(endpoint)
    const otherData = (await other.json()) as { copy: unknown }
    assert.isNull(otherData.copy)
    await expectStatus(first.request(endpoint, 'DELETE', { userId, revision: next.revision }), 200)
  })

  test('registration hashes credentials, reveals recovery once, and accepts old non-expiring sessions', async ({
    assert,
  }) => {
    const c = client()
    const address = await signup(c)
    const recoveryResponse = await c.request('/account/recovery')
    const recovery = (await recoveryResponse.json()) as any
    const code = recovery.flash.recoveryCode
    assert.match(code, /^[a-f0-9-]{44}$/)
    const user = await db.from('users').where('email', address).firstOrFail()
    assert.notEqual(user.password, password)
    assert.isTrue(await hash.verify(user.password, password))
    assert.equal(user.recovery_hash, recoveryDigest(code))
    const session = await db.from('account_sessions').where('user_id', user.id).firstOrFail()
    assert.notProperty(session, 'expires_at')
    assert.notEqual(session.token_hash, c.cookies.get(accountCookie))
    await db
      .from('account_sessions')
      .where('id', session.id)
      .update({ created_at: '2000-01-01T00:00:00.000Z', last_used_at: '2000-01-01T00:00:00.000Z' })
    const persistent = client()
    persistent.cookies.set(accountCookie, c.cookies.get(accountCookie)!)
    const response = await persistent.request('/settings/account')
    const page = (await response.json()) as any
    assert.equal(response.status, 200)
    assert.equal(page.props.account.email, address)
    assert.notProperty(page.props.account, 'password')
    assert.notInclude(JSON.stringify(page), session.token_hash)
    assert.notInclude(JSON.stringify(page), code)
    const againResponse = await c.request('/account/recovery')
    const again = (await againResponse.json()) as any
    assert.isUndefined(again.flash.recoveryCode)
    assert.include(
      response.headers.getSetCookie().find((cookie) => cookie.startsWith(accountCookie))!,
      'HttpOnly'
    )
  })

  test('login normalizes email, rejects bad credentials, returns safely, and logout revokes a copied cookie', async ({
    assert,
  }) => {
    const c = client()
    const address = await signup(c)
    await c.request('/logout', 'POST')
    await c.request('/login')
    const bad = await c.request('/login', 'POST', {
      email: address,
      password: 'incorrect password',
    })
    assert.equal(bad.headers.get('location'), '/login?next=%2Fdashboard')
    const errorResponse = await c.request('/login')
    const error = (await errorResponse.json()) as any
    assert.equal(error.props.errors.password, 'The email or password is incorrect.')
    const signedIn = await c.request('/login', 'POST', {
      email: address.toUpperCase(),
      password,
      next: '/bible?book=john&chapter=3',
    })
    assert.equal(signedIn.headers.get('location'), '/bible?book=john&chapter=3')
    const copy = client()
    copy.cookies.set(accountCookie, c.cookies.get(accountCookie)!)
    await c.request('/logout', 'POST')
    const revokedResponse = await copy.request('/settings/account')
    assert.equal(revokedResponse.headers.get('location'), '/login?next=%2Fsettings%2Faccount')
    const bibleResponse = await c.request('/bible')
    assert.equal(bibleResponse.status, 200)
    for (const path of [
      '//evil.example',
      '/\\evil.example',
      'https://evil.example',
      '/login',
      '/logout',
      '/\nevil',
    ])
      assert.equal(safeReturnTo(path), '/dashboard')
  })

  test('password reset consumes the code, revokes every session, and rejects replay', async ({
    assert,
  }) => {
    const c = client()
    const address = await signup(c)
    const codeResponse = await c.request('/account/recovery')
    const codePage = (await codeResponse.json()) as any
    const code = codePage.flash.recoveryCode
    const reset = client()
    await reset.request('/forgot-password')
    const nextPassword = 'a'.repeat(200)
    const response = await reset.request('/forgot-password', 'POST', {
      email: address,
      code,
      password: nextPassword,
      password_confirmation: nextPassword,
    })
    assert.equal(response.headers.get('location'), '/login')
    const user = await db.from('users').where('email', address).firstOrFail()
    assert.isNull(user.recovery_hash)
    assert.isTrue(await hash.verify(user.password, nextPassword))
    assert.lengthOf(await db.from('account_sessions').where('user_id', user.id), 0)
    const revoked = await c.request('/settings/account')
    assert.equal(revoked.status, 302)
    await reset.request('/forgot-password')
    const replay = await reset.request('/forgot-password', 'POST', {
      email: address,
      code,
      password,
      password_confirmation: password,
    })
    assert.equal(replay.headers.get('location'), '/forgot-password')
    const afterReplay = await db.from('users').where('id', user.id).firstOrFail()
    assert.isTrue(await hash.verify(afterReplay.password, nextPassword))
  })

  test('account updates require the password and password changes revoke other sessions', async ({
    assert,
  }) => {
    const c = client()
    const address = await signup(c)
    const other = client()
    await other.request('/login')
    await other.request('/login', 'POST', { email: address, password })
    const response = await c.request('/settings/account/profile', 'POST', {
      name: 'Changed Reader',
      email: address,
      current_password: 'incorrect',
    })
    assert.equal(response.headers.get('location'), '/settings/account')
    const beforeUpdate = await db.from('users').where('email', address).firstOrFail()
    assert.equal(beforeUpdate.full_name, 'Test Reader')
    await c.request('/settings/account/profile', 'POST', {
      name: 'Changed Reader',
      email: address,
      current_password: password,
    })
    const afterUpdate = await db.from('users').where('email', address).firstOrFail()
    assert.equal(afterUpdate.full_name, 'Changed Reader')
    await c.request('/settings/account/password', 'POST', {
      current_password: password,
      password: 'b'.repeat(200),
      password_confirmation: 'b'.repeat(200),
    })
    const currentResponse = await c.request('/settings/account')
    assert.equal(currentResponse.status, 200)
    const otherResponse = await other.request('/settings/account')
    assert.equal(otherResponse.status, 302)
    await other.request('/login')
    await other.request('/login', 'POST', { email: address, password: 'b'.repeat(200) })
    const longPasswordLogin = await other.request('/settings/account')
    assert.equal(longPasswordLogin.status, 200)
  })

  test('users can revoke only their own sessions and account routes require login', async ({
    assert,
  }) => {
    const c = client()
    await signup(c)
    const other = client()
    const otherEmail = await signup(other)
    const user = await db.from('users').where('email', otherEmail).firstOrFail()
    const session = await db.from('account_sessions').where('user_id', user.id).firstOrFail()
    await c.request(`/settings/account/sessions/${session.id}`, 'DELETE')
    const otherResponse = await other.request('/settings/account')
    assert.equal(otherResponse.status, 200)
    const guest = client()
    await guest.request('/login')
    const unauthorized = await guest.request('/settings/account/profile', 'POST', {
      name: 'Attacker',
      email: otherEmail,
      current_password: password,
    })
    assert.equal(unauthorized.status, 302)
    const unchanged = await db.from('users').where('id', user.id).firstOrFail()
    assert.equal(unchanged.full_name, 'Test Reader')
  })

  test('validation, duplicate accounts, and CSRF protection prevent unwanted changes', async ({
    assert,
  }) => {
    const c = client()
    const address = await signup(c)
    const guest = client()
    await guest.request('/signup')
    await guest.request('/signup', 'POST', {
      name: 'Duplicate',
      email: address,
      password,
      password_confirmation: password,
    })
    assert.lengthOf(await db.from('users').where('email', address), 1)
    const newEmail = newAddress()
    await guest.request('/signup', 'POST', {
      name: 'Invalid',
      email: newEmail,
      password: '',
      password_confirmation: '',
    })
    assert.isNull(await db.from('users').where('email', newEmail).first())
    await guest.request('/signup', 'POST', {
      name: 'Invalid',
      email: newEmail,
      password: 'short',
      password_confirmation: 'different',
    })
    assert.isNull(await db.from('users').where('email', newEmail).first())
    await guest.request(
      '/signup',
      'POST',
      { name: 'Invalid', email: newEmail, password, password_confirmation: password },
      false
    )
    assert.isNull(await db.from('users').where('email', newEmail).first())
  })

  test('persistent throttling caps repeated attempts and new recovery codes have high entropy', async ({
    assert,
    cleanup,
  }) => {
    const ip = randomUUID()
    const address = newAddress()
    cleanup(async () => {
      await db
        .from('account_attempts')
        .where('key', digest(`ip:${ip}`))
        .delete()
    })
    const ctx = { request: { ip: () => ip } } as unknown as HttpContext
    for (let i = 0; i < 12; i++) assert.isTrue(await allowAccountAttempt(ctx, address))
    assert.isFalse(await allowAccountAttempt(ctx, address))
    assert.equal(new Set(Array.from({ length: 100 }, recoveryCode)).size, 100)
  })
})
