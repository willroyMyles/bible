import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { listDevotionals, saveDevotionals, syncDevotionals } from '#services/devotionals'
import { parseImpactusPost } from '#services/impactus_parser'
import { impactusPost } from '../fixtures/impactus.js'

test.group('Devotional library', (group) => {
  group.each.setup(async () => {
    const settings = await db.from('devotional_settings').where('source', 'impactus').firstOrFail()
    await db
      .from('devotional_settings')
      .where('source', 'impactus')
      .update({ lock_until: 0, page_size: 12, preview_length: 160, show_images: true })
    return async () => {
      const ids = await db.from('devotionals').where('source_id', '>=', 900000000).select('id')
      if (ids.length)
        await db
          .from('devotional_terms')
          .whereIn(
            'devotional_id',
            ids.map((row) => row.id)
          )
          .delete()
      await db.from('devotionals').where('source_id', '>=', 900000000).delete()
      await db.from('devotional_settings').where('source', 'impactus').update(settings)
    }
  })

  test('upserts persist metadata and replace terms; search combines terms and filters', async ({
    assert,
  }) => {
    const post = impactusPost()
    await saveDevotionals([parseImpactusPost(post)])
    await saveDevotionals([
      parseImpactusPost({ ...post, title: { rendered: 'Updated family hope' } }),
    ])
    const rows = await db.from('devotionals').where('source_id', post.id)
    assert.lengthOf(rows, 1)
    assert.equal(rows[0].title, 'Updated family hope')
    const result = await listDevotionals({
      search: 'hope jose',
      category: '900003',
      tag: '900004',
      author: '900001',
      from: '2026-11-10',
      to: '2026-11-10',
    })
    assert.equal(result.total, 1)
    assert.notProperty(result.devotionals[0], 'source_metadata')
    assert.notProperty(result.devotionals[0], 'search_text')
    const literal = await listDevotionals({ search: '%hope%' })
    const outsideDate = await listDevotionals({
      search: 'hope',
      author: '900001',
      from: '2026-11-11',
    })
    assert.equal(literal.total, 0)
    assert.equal(outsideDate.total, 0)
    const changed = impactusPost()
    changed.tags = []
    await saveDevotionals([parseImpactusPost(changed)])
    const removedTag = await listDevotionals({ tag: '900004' })
    assert.equal(removedTag.total, 0)
    assert.lengthOf(await db.from('devotional_terms').where('devotional_id', rows[0].id), 2)
  })

  test('pagination clamps safely and honors display settings', async ({ assert }) => {
    await saveDevotionals(
      Array.from({ length: 13 }, (_, i) =>
        parseImpactusPost({
          ...impactusPost(900000010 + i),
          title: { rendered: `QA pagination ${String(i).padStart(2, '0')}` },
          excerpt: { rendered: 'A long preview. '.repeat(60) },
        })
      )
    )
    await db.from('devotional_settings').update({ show_images: false })
    const first = await listDevotionals({ search: 'QA pagination', sort: 'title' })
    assert.lengthOf(first.devotionals, 12)
    assert.isAtMost(first.devotionals[0].excerpt.length, 160)
    assert.isNull(first.devotionals[0].imageUrl)
    const last = await listDevotionals({ search: 'QA pagination', page: 999, sort: 'title' })
    assert.equal(last.page, 2)
    assert.lengthOf(last.devotionals, 1)
    assert.equal(last.devotionals[0].title, 'QA pagination 12')
  })

  test('archive imports all pages, records success, and uses the fixed API', async ({ assert }) => {
    const urls: string[] = []
    const fetcher: typeof fetch = async (url) => {
      urls.push(String(url))
      const page = Number(new URL(String(url)).searchParams.get('page'))
      const count = page === 1 ? 100 : 1
      return Response.json(
        Array.from({ length: count }, (_, i) => impactusPost(900001000 + (page - 1) * 100 + i)),
        { headers: { 'X-WP-Total': '101', 'X-WP-TotalPages': '2' } }
      )
    }
    assert.equal(await syncDevotionals('archive', { fetcher, pauseMs: 0 }), 101)
    assert.lengthOf(urls, 2)
    assert.isTrue(
      urls.every((url) => url.startsWith('https://www.impactus.org/wp-json/wp/v2/posts?'))
    )
    const saved = await db.from('devotional_settings').firstOrFail()
    assert.equal(saved.source_total, 101)
    assert.isNotNull(saved.archive_synced_at)
    const library = await listDevotionals({})
    assert.equal(library.lastSyncedAt, saved.last_synced_at)
    assert.isFalse(library.syncing)
    assert.isNull(saved.last_error)
    assert.equal(saved.lock_until, 0)
  })

  test('partial pages, duplicate IDs, HTTP errors, and invalid content never replace the library', async ({
    assert,
  }) => {
    await saveDevotionals([parseImpactusPost(impactusPost())])
    const failures: (typeof fetch)[] = [
      async () => new Response('Blocked', { status: 403 }),
      async () =>
        new Response('<html>challenge</html>', { headers: { 'content-type': 'text/html' } }),
      async () =>
        Response.json([impactusPost()], { headers: { 'X-WP-Total': '2', 'X-WP-TotalPages': '1' } }),
      async () =>
        Response.json([impactusPost(), impactusPost()], {
          headers: { 'X-WP-Total': '2', 'X-WP-TotalPages': '1' },
        }),
      async (url) =>
        new URL(String(url)).searchParams.get('page') === '1'
          ? Response.json(
              Array.from({ length: 100 }, (_, i) => impactusPost(900002000 + i)),
              { headers: { 'X-WP-Total': '101', 'X-WP-TotalPages': '2' } }
            )
          : new Response('Unavailable', { status: 503 }),
    ]
    for (const fetcher of failures) {
      await assert.rejects(() => syncDevotionals('archive', { fetcher, pauseMs: 0 }))
      const count = await db
        .from('devotionals')
        .where('source_id', '>=', 900000000)
        .count('* as total')
        .first()
      assert.equal(Number(count.total), 1)
      const settings = await db.from('devotional_settings').firstOrFail()
      assert.isNotNull(settings.last_error)
      assert.equal(settings.lock_until, 0)
    }
  })

  test('concurrent imports are rejected without contacting the source', async ({ assert }) => {
    await db.from('devotional_settings').update({ lock_until: Date.now() + 60000 })
    await assert.rejects(
      () =>
        syncDevotionals('latest', {
          fetcher: async () => {
            throw new Error('Should not fetch')
          },
        }),
      /already running/
    )
  })

  test('public routes serve previews without article body and mutation routes require CSRF', async ({
    assert,
  }) => {
    await saveDevotionals([parseImpactusPost(impactusPost())])
    for (const path of ['/settings', '/devotionals?search=hope']) {
      const response = await fetch(`http://${env.get('HOST')}:${env.get('PORT')}${path}`, {
        headers: {
          'X-Inertia': 'true',
          'X-Inertia-Version': String(app.config.get('inertia.assetsVersion') ?? '1'),
          'Accept': 'application/json',
        },
      })
      assert.equal(response.status, 200)
      const payload = await response.text()
      assert.notInclude(payload, 'full body must never')
      assert.notInclude(payload, 'source_metadata')
    }
    const rejected = await fetch(
      `http://${env.get('HOST')}:${env.get('PORT')}/settings/devotionals/sync`,
      { method: 'POST', redirect: 'manual', headers: { Accept: 'application/json' } }
    )
    // Shield redirects an expired/missing token to the referring page in this app.
    assert.equal(rejected.status, 302)
    const settings = await db.from('devotional_settings').firstOrFail()
    assert.equal(settings.lock_until, 0)
  })
})
