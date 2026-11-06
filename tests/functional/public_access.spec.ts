import { test } from '@japa/runner'
import env from '#start/env'
import app from '@adonisjs/core/services/app'

const baseUrl = () => `http://${env.get('HOST')}:${env.get('PORT')}`

test('pages are accessible without an account and do not share user data', async ({ assert }) => {
  for (const [path, component] of [
    ['/', 'home'],
    ['/dashboard', 'dashboard'],
    ['/names', 'names'],
  ]) {
    const response = await fetch(`${baseUrl()}${path}`, {
      headers: {
        'X-Inertia': 'true',
        'X-Inertia-Version': String(app.config.get('inertia.assetsVersion') ?? '1'),
        'Accept': 'application/json',
      },
      redirect: 'manual',
    })
    assert.equal(response.status, 200)
    const page = (await response.json()) as { component: string; props: Record<string, unknown> }
    assert.equal(page.component, component)
    assert.notProperty(page.props, 'user')
  }
})

test('account and file-import endpoints are removed', async ({ assert }) => {
  for (const [path, method] of [
    ['/login', 'GET'],
    ['/signup', 'GET'],
    ['/login', 'POST'],
    ['/signup', 'POST'],
    ['/logout', 'POST'],
    ['/names/import', 'POST'],
  ]) {
    const response = await fetch(`${baseUrl()}${path}`, {
      method,
      headers: { Accept: 'application/json' },
      redirect: 'manual',
    })
    assert.equal(response.status, 404)
  }
})
