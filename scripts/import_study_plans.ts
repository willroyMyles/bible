// node --import=@poppinss/ts-exec scripts/import_study_plans.ts --download
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { BibleTalkClient } from '../app/services/bibletalk.js'
import type { StudyLesson } from '../shared/study_plans.js'

const cache = 'tmp/bibletalk-source'
await mkdir(cache, { recursive: true })
const client = new BibleTalkClient(async (url, init) => {
  const file = cache + '/' + new URL(String(url)).pathname.slice(1).replaceAll('/', '_')
  try {
    return new Response(await readFile(file, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT' || !process.argv.includes('--download'))
      throw error
  }
  const response = await fetch(url, init)
  if (response.ok) await writeFile(file, await response.clone().text())
  return response
})
const plans = []
for (const item of await client.plans()) plans.push(await client.plan(item.slug))
const queue = [
  ...new Set(plans.flatMap((p) => p.series.flatMap((s) => s.lessons.map((l) => l.slug)))),
]
const lessons: Record<string, StudyLesson> = {}
let cursor = 0
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (cursor < queue.length) {
      const slug = queue[cursor++]
      try {
        const lesson = await client.lesson(slug)
        if (lesson.textError) throw new Error('Missing transcript')
        lessons[slug] = lesson
      } catch (error) {
        console.warn(slug, String(error))
      }
    }
  })
)
if (Object.keys(lessons).length !== queue.length)
  throw new Error('Incomplete download. Run again to resume.')
const ordered = queue.map((slug) => lessons[slug])
await writeFile(
  'resources/bible/study-plans.json.gz',
  gzipSync(JSON.stringify({ plans, lessons: ordered }))
)
console.log(
  plans.length,
  'plans,',
  ordered.length,
  'lessons,',
  ordered.filter((l) => l.paragraphs.length).length,
  'transcripts'
)
