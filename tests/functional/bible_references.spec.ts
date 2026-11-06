import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { bibleTopics } from '../../app/data/bible_topics.js'
import { browseReferences } from '#services/bible_references'
import { readReference } from '#services/bible_reader'

test('Every topical passage resolves to the bundled Bible text', ({ assert }) => {
  assert.equal(new Set(bibleTopics.map((topic) => topic.id)).size, bibleTopics.length)
  for (const topic of bibleTopics) {
    const result = browseReferences(topic.id, '', 'all')
    assert.equal(result.selectedCategory?.id, topic.id)
    assert.equal(result.passages.length, topic.refs.length)
    for (const passage of result.passages) {
      const chapter = readReference(passage.reference)!
      assert.isNotNull(chapter, passage.reference)
      assert.deepEqual(
        passage.verses.map((verse) => verse.text),
        chapter.verses.slice(chapter.verse - 1, chapter.endVerse)
      )
    }
  }
})

test('Reference browsing searches topics, filters testaments, and connects shared passages', ({
  assert,
}) => {
  assert.equal(browseReferences(undefined, '', undefined).selectedCategory?.id, 'faith')
  assert.equal(browseReferences(undefined, ' WORRY ', 'all').selectedCategory?.id, 'anxiety')
  const old = browseReferences('prayer', '', 'old')
  assert.lengthOf(old.passages, 2)
  assert.isTrue(old.passages.every((passage) => passage.testament === 'Old Testament'))
  const current = browseReferences('prayer', '', 'new')
  assert.lengthOf(current.passages, 3)
  assert.isTrue(current.passages.every((passage) => passage.testament === 'New Testament'))
  const shared = current.passages.find((passage) => passage.reference === 'Philippians 4:6-7')!
  assert.includeMembers(
    shared.relatedCategories.map((category) => category.id),
    ['anxiety', 'peace']
  )
  assert.isNull(browseReferences(undefined, 'nonexistent topic', 'all').selectedCategory)
  assert.isEmpty(browseReferences(undefined, 'nonexistent topic', 'all').passages)
  const malformed = browseReferences(['prayer'], ['search'], ['new'])
  assert.equal(malformed.search, '')
  assert.equal(malformed.testament, 'all')
})

test('Reference page is public and returns only the selected category’s Bible passages', async ({
  assert,
}) => {
  const response = await fetch(
    `http://${env.get('HOST')}:${env.get('PORT')}/reference?category=love&testament=new`,
    {
      headers: {
        'X-Inertia': 'true',
        'X-Inertia-Version': String(app.config.get('inertia.assetsVersion') ?? '1'),
        'Accept': 'application/json',
      },
    }
  )
  assert.equal(response.status, 200)
  const result = (await response.json()) as {
    component: string
    props: ReturnType<typeof browseReferences>
  }
  assert.equal(result.component, 'reference')
  assert.equal(result.props.selectedCategory?.name, 'Love')
  assert.lengthOf(result.props.categories, 24)
  assert.lengthOf(result.props.passages, 3)
  assert.include(result.props.passages[0].verses[0].text, 'For God so loved the world')
})
