import { test } from '@japa/runner'
import { expandGraphBook, type GraphBook } from '../../shared/reference_graph.js'

const books: GraphBook[] = [
  {
    id: 'a',
    name: 'A',
    testament: 'Old Testament',
    chapterCount: 2,
    start: 0,
    end: 4,
    chapterStarts: [0, 2],
  },
  {
    id: 'b',
    name: 'B',
    testament: 'Old Testament',
    chapterCount: 1,
    start: 4,
    end: 6,
    chapterStarts: [4],
  },
  {
    id: 'c',
    name: 'C',
    testament: 'New Testament',
    chapterCount: 1,
    start: 6,
    end: 8,
    chapterStarts: [6],
  },
]

test('expanded graph groups chapter and verse references and includes every book crossed by a range', ({
  assert,
}) => {
  const result = expandGraphBook(
    books,
    books[0],
    [
      [0, 4, 6], // One passage spanning B and C, not three separate references.
      [0, 4, 5],
      [2, 0, 0], // Keep references within the source book too.
      [4, 0, 0], // Incoming references do not belong to this source book.
    ],
    1
  )
  assert.deepEqual(
    result.chapters.map((node) => node.total),
    [2, 1]
  )
  assert.deepEqual(
    [...result.chapters[0].targets],
    [
      [1, 2],
      [2, 1],
    ]
  )
  assert.deepEqual([...result.chapters[1].targets], [[0, 1]])
  assert.deepEqual(
    result.verses.map((node) => node.total),
    [2, 0]
  )
  assert.deepEqual(
    [...result.verses[0].targets],
    [
      [1, 2],
      [2, 1],
    ]
  )
  assert.equal(result.verses[1].targets.size, 0)
})

test('expanded graph preserves empty chapters and handles the final chapter boundary', ({
  assert,
}) => {
  const result = expandGraphBook(books, books[0], [[3, 7, 7]], 2)
  assert.deepEqual(
    result.chapters.map((node) => node.total),
    [0, 1]
  )
  assert.deepEqual(
    result.verses.map((node) => node.total),
    [0, 1]
  )
  assert.deepEqual([...result.verses[1].targets], [[2, 1]])
  assert.lengthOf(expandGraphBook(books, books[0], [], null).verses, 0)
})
