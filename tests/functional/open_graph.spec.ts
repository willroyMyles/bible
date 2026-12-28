import { test } from '@japa/runner'
import { Parser } from 'htmlparser2'
import { appUrl } from '#config/app'
import env from '#start/env'

const baseUrl = () => `http://${env.get('HOST')}:${env.get('PORT')}`

async function metadata(path: string) {
  const response = await fetch(baseUrl() + path, { headers: { Accept: 'text/html' } })
  if (!response.ok) throw new Error(`${path} returned ${response.status}`)
  const tags: Record<string, string> = {}
  const parser = new Parser({
    onopentag(name, attrs) {
      if (name === 'meta') tags[attrs.property || attrs.name] = attrs.content
    },
  })
  const html = await response.text()
  parser.end(html.split('</head>')[0])
  return tags
}

test('the initial HTML includes a large social card with a public image', async ({ assert }) => {
  const tags = await metadata('/?utm_source=test')
  assert.equal(tags['og:type'], 'website')
  assert.equal(tags['og:site_name'], 'Bible')
  assert.equal(tags['og:title'], 'Explore the Bible')
  assert.include(tags['og:description'], 'Read Scripture')
  assert.equal(tags['og:url'], new URL('/', appUrl).href)
  assert.equal(tags['og:image'], new URL('/og.jpg', appUrl).href)
  assert.equal(tags['twitter:card'], 'summary_large_image')
  for (const key of ['title', 'description', 'image', 'image:alt']) {
    assert.equal(tags[`twitter:${key}`], tags[`og:${key}`])
  }
  const image = await fetch(baseUrl() + new URL(tags['og:image']).pathname)
  assert.equal(image.status, 200)
  assert.equal(image.headers.get('content-type'), 'image/jpeg')
})

test('shared passages retain the verse range and translation without unrelated parameters', async ({
  assert,
}) => {
  const tags = await metadata('/bible?reference=John+3%3A16-17&translation=web&utm_source=test')
  assert.equal(tags['og:title'], 'John 3:16–17 (WEB) · Bible')
  assert.include(tags['og:description'], 'World English Bible')
  assert.equal(
    tags['og:url'],
    new URL('/bible?book=john&chapter=3&translation=web&verse=16&endVerse=17', appUrl).href
  )
})
