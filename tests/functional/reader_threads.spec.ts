import { test } from '@japa/runner'
import env from '#start/env'
import {
  readChapterThreads,
  browseCrossReferences,
  browseReferenceGraph,
} from '#services/bible_cross_references'

test('Threads preserve quotation links, incoming range interiors and canonical remaps', ({
  assert,
}) => {
  const outgoing = readChapterThreads('matthew', '4', '4', 'outgoing', 'all', '1')!
  assert.equal(outgoing.total, browseCrossReferences('Matthew 4:4', 'all', '1').total)
  assert.isTrue(outgoing.passages.some((item) => item.reference === 'Deuteronomy 8:3'))
  assert.equal(outgoing.nodes[3].total, outgoing.total)
  assert.lengthOf(outgoing.books, 66)
  const incoming = readChapterThreads('proverbs', '8', '25', 'incoming', 'all', '1')!
  const pages = Array.from(
    { length: incoming.totalPages },
    (_, index) =>
      readChapterThreads('proverbs', '8', '25', 'incoming', 'all', String(index + 1))!.passages
  ).flat()
  assert.isTrue(pages.some((item) => item.reference === 'Genesis 1:1'))
  assert.isTrue(pages.every((item) => item.direction === 'incoming'))
  const recovered = readChapterThreads('3-john', '1', '14', 'outgoing', 'all', '1')!
  assert.isTrue(recovered.passages.some((item) => item.reference === 'John 10:3'))
  const range = browseCrossReferences('2 John 1:1', 'all', '1').passages.find(
    (item) => item.reference === '2 John 1:13–3 John 1:14'
  )!
  assert.exists(range)
  assert.deepEqual(
    range.chapters.map((item) => item.reference),
    ['2 John 1:13', '3 John 1:1-14']
  )
})

test('Threads filter votes, paginate and reject invalid chapter and verse input', ({ assert }) => {
  const all = readChapterThreads('john', '3', '16', 'both', 'all', '1')!
  const supported = readChapterThreads('john', '3', '16', 'both', undefined, '1')!
  assert.isAbove(all.total, supported.total)
  assert.isTrue(supported.passages.every((item) => item.votes >= 4))
  const pages = Array.from(
    { length: all.totalPages },
    (_, index) => readChapterThreads('john', '3', '16', 'both', 'all', String(index + 1))!.passages
  ).flat()
  assert.lengthOf(pages, all.total)
  assert.equal(new Set(pages.map((item) => item.key)).size, all.total)
  assert.equal(readChapterThreads('john', '3', '16', 'both', 'all', '99999')!.page, all.totalPages)
  assert.equal(readChapterThreads('genesis', '1', '13', 'outgoing', 'all', '1')!.total, 0)
  for (const verse of ['0', '-1', '1.5', '999', '1e1', ['1']])
    assert.isNull(readChapterThreads('john', '3', verse, 'both', 'all', '1'))
  assert.isNull(readChapterThreads('unknown', '1', '1', 'both', 'all', '1'))
})

test('Threads endpoint returns only chapter summaries and a page of previews', async ({
  assert,
}) => {
  const base = `http://${env.get('HOST')}:${env.get('PORT')}`
  const response = await fetch(
    `${base}/bible/threads?book=john&chapter=3&verse=16&direction=both&votes=all`
  )
  assert.equal(response.status, 200)
  const data = (await response.json()) as NonNullable<ReturnType<typeof readChapterThreads>>
  assert.lengthOf(data.nodes, 36)
  assert.lengthOf(data.passages, 20)
  assert.isBelow(JSON.stringify(data).length, 100000)
  const invalid = await fetch(`${base}/bible/threads?book=john&chapter=3&verse=999`)
  assert.equal(invalid.status, 404)
})

test('Graph and Threads agree on ranked ranges, directions, votes and page totals', ({
  assert,
}) => {
  for (const direction of ['incoming', 'outgoing', 'both']) {
    for (const votes of ['supported', 'all']) {
      const graph = browseReferenceGraph(
        'Proverbs 8:25',
        undefined,
        '1',
        undefined,
        direction,
        votes
      )
      const threads = readChapterThreads('proverbs', '8', '25', direction, votes, '1')!
      assert.equal(graph.total, threads.total)
      assert.equal(graph.totalPages, threads.totalPages)
      assert.deepEqual(
        graph.passages.map((item) => [item.reference, item.direction, item.votes]),
        threads.passages.map((item) => [item.reference, item.direction, item.votes])
      )
    }
  }
})

test('Thread previews use KJV for the whole quote if a translated range omits a verse', async ({
  assert,
}) => {
  const base = `http://${env.get('HOST')}:${env.get('PORT')}`
  const response = await fetch(
    `${base}/bible/threads?book=acts&chapter=2&verse=38&translation=rv&votes=all`
  )
  const data = (await response.json()) as NonNullable<ReturnType<typeof readChapterThreads>>
  const passage = data.passages.find((item) => item.reference === 'Acts 8:36–38')!
  assert.isTrue(passage.fallback)
  assert.include(passage.text, 'I believe that Jesus Christ is the Son of God')
  assert.isTrue(data.passages.some((item) => !item.fallback))
})
