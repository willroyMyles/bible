import { test } from '@japa/runner'
import { BibleTalkClient, validStudySlug } from '#services/bibletalk'
import { parsePlanProgress } from '../../shared/study_plans.js'

const catalog = [{ slug: 'basic', title: 'Basic', type_id: 1 }]
const plan = {
  slug: 'basic',
  title: 'Basic',
  level: 1,
  series: [
    {
      slug: 'foundations',
      title: 'Foundations',
      items: [{ slug: 'lesson-one', title: 'First lesson', excerpt: '<b>Introduction</b>' }],
    },
  ],
}

test('BibleTalk preserves ordered plans and lessons, caches and deduplicates requests', async ({
  assert,
}) => {
  const urls: string[] = []
  const client = new BibleTalkClient(async (url) => {
    urls.push(String(url))
    return Response.json(String(url).endsWith('/plans.json') ? catalog : plan)
  })
  const [first, second] = await Promise.all([client.plans(), client.plans()])
  assert.deepEqual(first, [{ slug: 'basic', title: 'Basic', level: 1 }])
  assert.deepEqual(first, second)
  await client.plans()
  const detail = await client.plan('basic')
  assert.equal(detail.series[0].lessons[0].excerpt, 'Introduction')
  assert.deepEqual(urls, [
    'https://bibletalk.tv/plans.json',
    'https://bibletalk.tv/plans/basic.json',
  ])
  await assert.rejects(() => client.plan('../private'))
  assert.lengthOf(urls, 2)
})

test('lessons render safe text, validate media, and retain discussion questions', async ({
  assert,
}) => {
  const urls: string[] = []
  const client = new BibleTalkClient(async (url) => {
    urls.push(String(url))
    return String(url).endsWith('.body.html')
      ? new Response(
          '<h2>Read here</h2><p>Love &amp; hope.</p><script>bad()</script><a href="javascript:bad()">Safe words</a>'
        )
      : Response.json({
          slug: 'lesson-one',
          title: 'First lesson',
          teacher: { name: 'Teacher' },
          body_html_url: 'https://bibletalk.tv/lesson-one.body.html',
          youtube: { id: 'abcdefghijk', embed: '<script>bad()</script>' },
          video: { url: 'https://evil.example/video.mp4' },
          audio: { url: 'https://bibletalk.tv/lesson-one.mp3' },
          discussion_questions: ['<b>What did you learn?</b>'],
        })
  })
  const lesson = await client.lesson('lesson-one')
  assert.deepEqual(lesson.paragraphs, ['Read here', 'Love & hope.', 'Safe words'])
  assert.isNull(lesson.videoUrl)
  assert.equal(lesson.audioUrl, 'https://bibletalk.tv/lesson-one.mp3')
  assert.equal(lesson.youtubeId, 'abcdefghijk')
  assert.deepEqual(lesson.questions, ['What did you learn?'])
  assert.lengthOf(urls, 2)
})

test('transcript failures preserve playable lessons; unsafe upstream URLs are never fetched', async ({
  assert,
}) => {
  let calls = 0
  const client = new BibleTalkClient(async () => {
    calls++
    return Response.json({
      slug: 'lesson-one',
      title: 'Lesson',
      body_html_url: 'http://127.0.0.1/private',
      youtube: { id: 'bad"onload=' },
    })
  })
  const lesson = await client.lesson('lesson-one')
  assert.isTrue(lesson.textError)
  assert.isEmpty(lesson.paragraphs)
  assert.isNull(lesson.youtubeId)
  assert.equal(calls, 1)
})

test('failed requests can be retried and malformed catalogs are rejected', async ({ assert }) => {
  let calls = 0
  const client = new BibleTalkClient(async () =>
    ++calls === 1 ? new Response('Unavailable', { status: 503 }) : Response.json(catalog)
  )
  await assert.rejects(() => client.plans())
  assert.lengthOf(await client.plans(), 1)
  const malformed = new BibleTalkClient(async () => Response.json({ plans: [] }))
  await assert.rejects(() => malformed.plans())
  const oversized = new BibleTalkClient(async () => new Response('x'.repeat(4_000_001)))
  await assert.rejects(() => oversized.plans(), 'BibleTalk response is too large')
})

test('saved study progress handles duplicate lessons and refuses corrupt data', ({ assert }) => {
  assert.deepEqual(parsePlanProgress(null), {})
  assert.deepEqual(parsePlanProgress('{"basic":{"completed":["one","one"],"lastLesson":"two"}}'), {
    basic: { completed: ['one'], lastLesson: 'two' },
  })
  assert.throws(() => parsePlanProgress('{broken'))
  assert.throws(() => parsePlanProgress('{"basic":{"completed":"one"}}'))
})

test('source identifiers preserve uppercase Roman numerals without allowing URL syntax', ({
  assert,
}) => {
  assert.isTrue(validStudySlug('I-timothy'))
  assert.isTrue(validStudySlug('introduction-to-II-thessalonians'))
  for (const value of ['../secret', 'https://example.com', 'lesson?redirect=x', 'a/b', 'a%2fb'])
    assert.isFalse(validStudySlug(value))
})
