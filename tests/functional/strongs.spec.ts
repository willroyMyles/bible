import { test } from '@japa/runner'
import env from '#start/env'
import { browseStrongs, strongChapter, strongEntry } from '#services/strongs'
import { bibleBooks, readChapter } from '#services/bible_reader'
import { readTranslation } from '#services/reader_translations'

const browse = (overrides: Partial<Parameters<typeof browseStrongs>[0]> = {}) =>
  browseStrongs({ query: '', id: '', book: '', language: '', page: 1, passage: '', ...overrides })

test('concordance validates all verse spans and keeps every KJV verse unchanged', async ({
  assert,
}) => {
  let count = 0
  let aligned = 0
  const ids = new Set<string>()
  for (const book of bibleBooks) {
    for (let c = 1; c <= book.chapterCount; c++) {
      const original = readChapter(book.id, String(c))!
      const words = strongChapter(book.id, c)
      assert.lengthOf(Object.keys(words), original.verses.length)
      for (const [number, verse] of Object.entries(words)) {
        count++
        for (const word of verse.words) for (const id of word.ids) ids.add(id)
        if (verse.spans === null) continue
        aligned++
        let offset = 0
        const text = original.verses[Number(number) - 1]
        for (const span of verse.spans) {
          assert.isAtLeast(span.start, offset)
          assert.isAbove(span.end, span.start)
          assert.isAtMost(span.end, text.length)
          assert.match(text.slice(span.start, span.end), /\w/)
          offset = span.end
        }
      }
    }
  }
  for (const id of ids) assert.isNotNull(strongEntry(id), id)
  assert.equal(count, 31102)
  assert.equal(aligned, 30247)
  const john = await readTranslation('john', '3', 'kjv')
  assert.deepEqual(john!.verses, readChapter('john', '3')!.verses)
  const loved = john!.strongs![16].spans!.find((s) => s.ids.includes('G25'))!
  assert.equal(john!.verses[15].slice(loved.start, loved.end), 'loved')
  assert.deepEqual(strongChapter('genesis', 1)[1].spans![2].ids, ['H853', 'H1254'])
  assert.isNull(strongChapter('genesis', 4)[22].spans)
  assert.isUndefined((await readTranslation('john', '3', 'web'))!.strongs)
})

test('dictionary search and distinct verse occurrences support ids, languages, filters and pagination', ({
  assert,
}) => {
  assert.equal(browse().total, 18085)
  assert.lengthOf(browse().entries, 25)
  assert.equal(strongEntry('g00025')!.id, 'G25')
  assert.isNull(strongEntry('G99999'))
  assert.isNull(strongEntry('../G25'))
  assert.equal(browse({ query: 'g00025' }).entries[0].id, 'G25')
  assert.isTrue(browse({ query: 'loved', language: 'G' }).entries.some((e) => e.id === 'G25'))
  assert.equal(browse({ query: 'ἀγαπάω' }).entries[0].id, 'G25')
  assert.isTrue(browse({ query: 'agapao' }).entries.some((e) => e.id === 'G25'))
  assert.equal(browse({ query: 'G25', language: 'H' }).total, 0)
  assert.equal(browse({ query: 'zzznomatchzzz' }).total, 0)
  const entry = browse({ id: 'G25', book: 'john', passage: 'John 3:16' })
  assert.equal(entry.selected!.verseCount, 109)
  assert.isTrue(entry.occurrences.some((o) => o.reference === 'John 3:16'))
  assert.equal(new Set(entry.occurrences.map((o) => o.reference)).size, entry.occurrences.length)
  assert.include(entry.passage!.href, 'verse=16')
  assert.equal(browse({ id: 'G25', page: 999 }).page, 5)
  assert.equal(browse({ id: 'G25', book: 'genesis' }).total, 0)
  assert.isNull(browse({ passage: 'javascript:alert(1)' }).passage)
})

test('STEPBible adds searchable senses and new entries without replacing historical definitions', async ({
  assert,
}) => {
  const { readFile } = await import('node:fs/promises')
  const { gunzipSync } = await import('node:zlib')
  const original = JSON.parse(
    gunzipSync(await readFile('resources/bible/strongs/concordance.json.gz')).toString()
  )
  for (const [id, entry] of Object.entries(original.entries)) {
    const enriched = strongEntry(id)!
    assert.isDefined(enriched.stepBible, id)
    for (const [field, value] of Object.entries(entry as Record<string, unknown>)) {
      assert.deepEqual(enriched[field as keyof typeof enriched], value, `${id}.${field}`)
    }
  }
  const created = strongEntry('H1254')!
  assert.deepEqual(
    created.stepBible!.senses.map((sense) => sense.id),
    ['H1254A', 'H1254B']
  )
  assert.equal(strongEntry('H0002')!.stepBible!.senses[0].language, 'aramaic')
  assert.equal(strongEntry('G0025')!.stepBible!.id, 'G0025')
  assert.isNull(strongEntry('H1254A'))
  assert.equal(browse({ query: 'H1254B' }).entries[0].id, 'H1254')
  assert.equal(
    browse({ query: 'to fatten' }).entries.some((entry) => entry.id === 'H1254'),
    true
  )
  const added = browse({ id: 'G6000' })
  assert.equal(added.selected!.dictionarySource, 'stepbible')
  assert.equal(added.selected!.stepBible!.senses[0].gloss, 'to report')
  assert.equal(added.selected!.verseCount, 0)
  assert.deepEqual(added.occurrences, [])
  assert.equal(
    browse({ query: 'ἀγγέλλω' }).entries.some((entry) => entry.id === 'G6000'),
    true
  )
})

test('concordance endpoints reject malformed inputs and provide bounded lookup payloads', async ({
  assert,
}) => {
  const base = `http://${env.get('HOST')}:${env.get('PORT')}`
  for (const [path, status] of [
    ['/concordance', 200],
    ['/concordance?id=H7225', 200],
    ['/concordance?id=G99999', 404],
    ['/concordance?q[]=love', 400],
    ['/concordance?language=invalid', 400],
    ['/concordance?book=unknown', 400],
    ['/concordance?page=-1', 400],
    ['/concordance/lookup?ids=G25%7CH430', 200],
    ['/concordance/lookup?ids=G99999', 404],
    ['/concordance/lookup?ids[]=G25', 400],
    ['/concordance/lookup', 404],
    ['/concordance/chapter?book=genesis&chapter=1', 200],
    ['/concordance/chapter?book=genesis&chapter=51', 400],
    ['/concordance/chapter?book=unknown&chapter=1', 400],
    ['/concordance/chapter', 400],
  ] as const) {
    const response = await fetch(base + path)
    assert.equal(response.status, status, path)
  }
  const response = await fetch(`${base}/concordance/lookup?ids=G25%7CG25%7CH430`)
  const data = (await response.json()) as {
    entries: { id: string }[]
  }
  assert.deepEqual(
    data.entries.map((e) => e.id),
    ['G25', 'H430']
  )
})
