import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import env from '#start/env'
import {
  browseCrossReferences,
  browseReferenceGraph,
  browseReferenceSelection,
  browseBookReferences,
  graphBooks,
  graphEdges,
} from '#services/bible_cross_references'
import { readReference } from '#services/bible_reader'

test('Cross references connect a quotation to its source and use exact KJV text', ({ assert }) => {
  const initial = browseCrossReferences(undefined, undefined, undefined)
  assert.isNull(initial.source)
  assert.isNull(initial.error)
  assert.equal(initial.query, '')
  const result = browseCrossReferences('Matthew 4:4', undefined, undefined)
  assert.equal(result.source?.reference, 'Matthew 4:4')
  const deuteronomy = result.passages.find(
    (passage) => passage.firstReference === 'Deuteronomy 8:3'
  )!
  assert.exists(deuteronomy)
  assert.equal(deuteronomy.verses[0].text, readReference('Deuteronomy 8:3')!.verses[2])
  const genesis = browseCrossReferences('Genesis 1:1', 'all', '1')
  const range = Array.from(
    { length: genesis.totalPages },
    (_, i) => browseCrossReferences('Genesis 1:1', 'all', String(i + 1)).passages
  )
    .flat()
    .find((passage) => passage.firstReference === 'Proverbs 8:22')!
  assert.equal(range.verseCount, 9)
  assert.lengthOf(range.verses, 3)
  assert.equal(range.chapters[0].reference, 'Proverbs 8:22-30')
})

test('Cross references preserve multi-chapter passages with valid chapter previews', ({
  assert,
}) => {
  const result = browseCrossReferences('Genesis 11:31', 'all', '1')
  const passage = result.passages.find((item) => item.reference === 'Genesis 11:32–12:1')!
  assert.exists(passage)
  assert.deepEqual(
    passage.chapters.map((chapter) => chapter.reference),
    ['Genesis 11:32', 'Genesis 12:1']
  )
  for (const chapter of passage.chapters) assert.isNotNull(readReference(chapter.reference))
})

test('Cross references validate input, filter testaments and paginate without losing results', ({
  assert,
}) => {
  assert.equal(browseCrossReferences(' psalm 22:1 ', 'all', undefined).query, 'Psalms 22:1')
  for (const input of ['', 'John 3:999', 'John 3:16-17', 'Unknown 1:1', ['John 3:16']]) {
    const result = browseCrossReferences(input, 'all', '1')
    assert.isNull(result.source)
    assert.isString(result.error)
    assert.isEmpty(result.passages)
  }
  const first = browseCrossReferences('John 3:16', 'all', '1')
  assert.isAbove(first.totalPages, 1)
  const all = Array.from(
    { length: first.totalPages },
    (_, i) => browseCrossReferences('John 3:16', 'all', String(i + 1)).passages
  ).flat()
  assert.equal(all.length, first.total)
  assert.equal(new Set(all.map((passage) => passage.reference)).size, all.length)
  for (const [filter, label] of [
    ['old', 'Old Testament'],
    ['new', 'New Testament'],
  ]) {
    const result = browseCrossReferences('John 3:16', filter, '1')
    assert.isTrue(result.passages.every((passage) => passage.testament === label))
    assert.equal(result.filteredTotal, all.filter((passage) => passage.testament === label).length)
  }
  assert.equal(browseCrossReferences('John 3:16', ['old'], '-2').page, 1)
  assert.equal(browseCrossReferences('John 3:16', 'all', '999999').page, first.totalPages)
  const empty = browseCrossReferences('Genesis 1:13', 'all', '1')
  assert.isNotNull(empty.source)
  assert.isNull(empty.error)
  assert.equal(empty.total, 0)
  assert.isEmpty(empty.passages)
})

test('Cross-reference page is public and returns only one page of connections', async ({
  assert,
}) => {
  const response = await fetch(
    `http://${env.get('HOST')}:${env.get('PORT')}/cross-references?verse=John%203%3A16`,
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
    props: ReturnType<typeof browseCrossReferences>
  }
  assert.equal(result.component, 'cross_references')
  assert.equal(result.props.source?.reference, 'John 3:16')
  assert.lengthOf(result.props.passages, 20)
})

test('Graph preserves every verse-level connection, target range and canonical book boundary', ({
  assert,
}) => {
  assert.lengthOf(graphBooks, 66)
  assert.lengthOf(graphEdges, 344794)
  assert.equal(graphBooks[0].start, 0)
  assert.equal(graphBooks.at(-1)!.end, 31102)
  for (let index = 1; index < graphBooks.length; index++) {
    assert.equal(graphBooks[index].start, graphBooks[index - 1].end)
  }
  assert.isTrue(
    graphEdges.every(
      ([source, start, end]) =>
        source >= 0 && source < 31102 && start >= 0 && start <= end && end < 31102
    )
  )
  const result = browseReferenceGraph('Matthew 4:4', undefined, undefined)
  const deuteronomy = graphBooks.find((book) => book.id === 'deuteronomy')!
  const target = deuteronomy.chapterStarts[7] + 2
  assert.equal(result.selectedBook, 'matthew')
  assert.isTrue(graphEdges.some(([from, to]) => from === result.sourceId && to === target))
  assert.equal(graphEdges.filter(([from]) => from === result.sourceId).length, result.total)
  const genesis = browseReferenceGraph('Genesis 1:1', undefined, undefined)
  const proverbs = graphBooks.find((book) => book.id === 'proverbs')!
  const range = graphEdges.find(
    ([from, to]) => from === genesis.sourceId && to === proverbs.chapterStarts[7] + 21
  )!
  assert.equal(range[2] - range[1] + 1, 9)
  const empty = browseReferenceGraph('Genesis 1:13', undefined, undefined)
  assert.equal(graphEdges.filter(([from]) => from === empty.sourceId).length, 0)
  assert.equal(browseReferenceGraph(undefined, 'john', undefined).selectedBook, 'john')
  assert.equal(browseReferenceGraph(undefined, 'invalid-book', undefined).selectedBook, '')
  assert.isNotNull(browseReferenceGraph('John 3:999', undefined, undefined).error)
})

test('Graph page keeps the large dataset out of page props and loads it through a compressed endpoint', async ({
  assert,
}) => {
  const base = `http://${env.get('HOST')}:${env.get('PORT')}`
  const response = await fetch(`${base}/cross-references?view=graph&verse=Matthew%204%3A4`, {
    headers: {
      'X-Inertia': 'true',
      'X-Inertia-Version': String(app.config.get('inertia.assetsVersion') ?? '1'),
      'Accept': 'application/json',
    },
  })
  assert.equal(response.status, 200)
  const result = (await response.json()) as {
    component: string
    props: ReturnType<typeof browseReferenceGraph>
  }
  assert.equal(result.component, 'reference_graph')
  assert.lengthOf(result.props.books, 66)
  assert.equal(result.props.source?.reference, 'Matthew 4:4')
  assert.notProperty(result.props, 'edges')
  const data = await fetch(`${base}/cross-references/graph-data`, {
    headers: { 'Accept-Encoding': 'gzip' },
  })
  assert.equal(data.status, 200)
  assert.equal(data.headers.get('content-encoding'), 'gzip')
  assert.deepEqual(await data.json(), graphEdges)
})

test('Book, chapter and verse browsing narrows connections and preserves exact preview ranges', ({
  assert,
}) => {
  const book = browseReferenceSelection(undefined, 'matthew', undefined)
  assert.equal(book.selectedBook, 'matthew')
  assert.isNull(book.selectedChapter)
  assert.isAbove(book.connectedBooks.find((entry) => entry.id === 'deuteronomy')!.count, 1)
  const chapter = browseReferenceSelection(undefined, 'matthew', '4')
  assert.equal(chapter.selectedChapter, 4)
  assert.lengthOf(chapter.chapterVerses, 25)
  const verse = browseReferenceSelection('Matthew 4:4', 'john', '3')
  assert.equal(verse.selectedBook, 'matthew')
  assert.equal(verse.selectedChapter, 4)
  const target = verse.connectedBooks.find((entry) => entry.id === 'deuteronomy')!
  const preview = browseBookReferences('Matthew 4:4', undefined, undefined, 'deuteronomy', '1')
  assert.equal(preview.total, target.count)
  assert.isTrue(preview.references.every((entry) => entry.source === 'Matthew 4:4'))
  assert.isTrue(
    preview.references.some((entry) =>
      entry.chapters.some((item) => item.reference === 'Deuteronomy 8:3')
    )
  )
  const all = browseBookReferences(undefined, 'matthew', undefined, 'deuteronomy', '1')
  const pages = Array.from(
    { length: all.totalPages },
    (_, index) =>
      browseBookReferences(undefined, 'matthew', undefined, 'deuteronomy', String(index + 1))
        .references
  ).flat()
  assert.equal(pages.length, all.total)
  assert.equal(all.total, book.connectedBooks.find((entry) => entry.id === 'deuteronomy')!.count)
  const inChapter = browseBookReferences(undefined, 'matthew', '4', 'deuteronomy', '1')
  assert.isTrue(inChapter.references.every((entry) => entry.source.startsWith('Matthew 4:')))
  const range = browseBookReferences('Genesis 11:31', undefined, undefined, 'genesis', '1')
  assert.isTrue(
    range.references.some(
      (entry) =>
        entry.chapters.map((item) => item.reference).join(',') === 'Genesis 11:32,Genesis 12:1'
    )
  )
  for (const entry of pages)
    for (const item of entry.chapters) assert.isNotNull(readReference(item.reference))
  assert.isEmpty(browseReferenceSelection('Genesis 1:13', undefined, undefined).connectedBooks)
  assert.isEmpty(browseReferenceSelection('John 3:999', 'john', undefined).connectedBooks)
  assert.isEmpty(browseBookReferences(undefined, 'invalid', '1', 'john', '1').references)
  assert.isEmpty(
    browseBookReferences('Matthew 4:4', undefined, undefined, 'invalid', '1').references
  )
  assert.equal(
    browseBookReferences(undefined, 'matthew', undefined, 'deuteronomy', '99999').page,
    all.totalPages
  )
})
