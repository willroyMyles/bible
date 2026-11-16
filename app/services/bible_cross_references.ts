import { threadDirection, type ChapterThreads } from '../../shared/reader_threads.js'
import { readFile } from 'node:fs/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import { bibleBooks, readChapter, readReference } from '#services/bible_reader'

type Connection = [start: number, end: number, votes: number]
const connections: Record<string, Connection[]> = JSON.parse(
  gunzipSync(await readFile(app.makePath('resources/bible/cross-references.json.gz'))).toString()
)
const verses = bibleBooks.flatMap((book) =>
  Array.from({ length: book.chapterCount }, (_, c) =>
    readChapter(book.id, String(c + 1))!.verses.map((text, v) => ({
      book: book.name,
      testament: book.testament,
      chapter: c + 1,
      number: v + 1,
      reference: `${book.name} ${c + 1}:${v + 1}`,
      text,
    }))
  ).flat()
)
const ids = new Map(verses.map((verse, index) => [verse.reference, index]))
const pageSize = 20

// Canonical verse ordinals keep the graph tied to the same source as the Cross tab.
let verseOffset = 0
export const graphBooks = bibleBooks.map((book) => {
  const start = verseOffset
  const chapterStarts = Array.from({ length: book.chapterCount }, (_, chapter) => {
    const offset = verseOffset
    verseOffset += readChapter(book.id, String(chapter + 1))!.verses.length
    return offset
  })
  return { ...book, start, end: verseOffset, chapterStarts }
})
const verseBooks = new Uint8Array(verses.length)
graphBooks.forEach((book, index) => verseBooks.fill(index, book.start, book.end))
export const graphEdges = Object.entries(connections).flatMap(([source, targets]) =>
  targets.map(([start, end]) => [Number(source), start, end] as const)
)
// Compress once, not on every request. Graph data loads only when opening Graph.
export const graphPayload = JSON.stringify(graphEdges)
export const compressedGraphPayload = gzipSync(graphPayload)

export function browseReferenceGraph(
  reference: unknown,
  book: unknown,
  page: unknown,
  chapter?: unknown
) {
  const result = browseCrossReferences(reference, 'all', page)
  return {
    ...result,
    ...browseReferenceSelection(reference, book, chapter),
    books: graphBooks,
    sourceId: result.source ? ids.get(result.source.reference)! : null,
    totalConnections: graphEdges.length,
  }
}

function referenceScope(reference: unknown, bookInput: unknown, chapterInput: unknown) {
  const parsed = readReference(reference)
  const source = parsed && parsed.verse === parsed.endVerse ? parsed : null
  const book = graphBooks.find((entry) =>
    source ? entry.id === source.selectedBook.id : entry.id === bookInput
  )
  const chapter = source ?? (book && chapterInput ? readChapter(book.id, chapterInput) : null)
  const start = book
    ? source
      ? book.chapterStarts[source.chapter - 1] + source.verse - 1
      : chapter
        ? book.chapterStarts[chapter.chapter - 1]
        : book.start
    : null
  const end =
    book && start !== null
      ? source
        ? start + 1
        : chapter
          ? start + chapter.verses.length
          : book.end
      : null
  // Invalid verse searches must never fall back to unrelated book connections.
  const edges =
    reference !== undefined && !source
      ? []
      : start === null
        ? []
        : graphEdges.filter(([from]) => from >= start && from < end!)
  return { book, chapter, edges }
}

export function browseReferenceSelection(
  reference: unknown,
  bookInput: unknown,
  chapterInput: unknown
) {
  const { book, chapter, edges } = referenceScope(reference, bookInput, chapterInput)
  return {
    books: bibleBooks,
    selectedBook: book?.id ?? '',
    selectedChapter: chapter?.chapter ?? null,
    chapterVerses: chapter?.verses ?? [],
    connectedBooks: graphBooks
      .map((target) => ({
        id: target.id,
        name: target.name,
        count: edges.filter(([, start, end]) => start < target.end && end >= target.start).length,
      }))
      .filter((target) => target.count > 0),
  }
}

export function browseBookReferences(
  reference: unknown,
  book: unknown,
  chapter: unknown,
  targetInput: unknown,
  pageInput: unknown
) {
  const target = graphBooks.find((entry) => entry.id === targetInput)
  const { edges } = referenceScope(reference, book, chapter)
  const matches = target
    ? edges.filter(([, start, end]) => start < target.end && end >= target.start)
    : []
  const totalPages = Math.max(1, Math.ceil(matches.length / pageSize))
  const page = Math.min(
    totalPages,
    typeof pageInput === 'string' && /^[1-9]\d*$/.test(pageInput) ? Number(pageInput) : 1
  )
  return {
    page,
    totalPages,
    total: matches.length,
    references: matches.slice((page - 1) * pageSize, page * pageSize).map(([from, start, end]) => ({
      source: verses[from].reference,
      // Split ranges at chapter boundaries so every preview opens valid, highlighted verses.
      chapters: passage(Math.max(start, target!.start), Math.min(end, target!.end - 1)).chapters,
    })),
  }
}

function passage(start: number, end: number) {
  const first = verses[start]
  const last = verses[end]
  const reference =
    first.reference +
    (start === end
      ? ''
      : first.book !== last.book
        ? `–${last.reference}`
        : first.chapter !== last.chapter
          ? `–${last.chapter}:${last.number}`
          : `–${last.number}`)
  const chapters: { reference: string; label: string }[] = []
  for (let i = start; i <= end;) {
    const beginning = verses[i]
    let j = i
    while (
      j < end &&
      verses[j + 1].book === beginning.book &&
      verses[j + 1].chapter === beginning.chapter
    )
      j++
    chapters.push({
      reference: beginning.reference + (j > i ? `-${verses[j].number}` : ''),
      label: `${beginning.book} ${beginning.chapter}`,
    })
    i = j + 1
  }
  return {
    reference,
    firstReference: first.reference,
    testament: first.testament,
    verses: verses.slice(start, Math.min(end + 1, start + 3)),
    verseCount: end - start + 1,
    chapters,
  }
}

export function browseCrossReferences(
  referenceInput: unknown,
  testamentInput: unknown,
  pageInput: unknown
) {
  const query =
    referenceInput === undefined
      ? ''
      : typeof referenceInput === 'string'
        ? referenceInput.trim().slice(0, 100)
        : ''
  const parsed = readReference(query)
  const valid = parsed && parsed.verse === parsed.endVerse
  const canonical = valid ? `${parsed.selectedBook.name} ${parsed.chapter}:${parsed.verse}` : null
  const id = canonical ? ids.get(canonical) : undefined
  const testament = testamentInput === 'old' || testamentInput === 'new' ? testamentInput : 'all'
  const all = id === undefined ? [] : (connections[id] ?? [])
  const matches = all.filter(
    ([start]) =>
      testament === 'all' ||
      verses[start].testament === (testament === 'old' ? 'Old Testament' : 'New Testament')
  )
  const totalPages = Math.max(1, Math.ceil(matches.length / pageSize))
  const requestedPage =
    typeof pageInput === 'string' && /^[1-9]\d*$/.test(pageInput) ? Number(pageInput) : 1
  const page = Math.min(totalPages, requestedPage)
  return {
    query: canonical ?? query,
    testament,
    error:
      id === undefined && referenceInput !== undefined
        ? 'Enter a single Bible verse, such as John 3:16 or 1 Corinthians 13:4.'
        : null,
    source: id === undefined ? null : verses[id],
    total: all.length,
    filteredTotal: matches.length,
    page,
    totalPages,
    passages: matches
      .slice((page - 1) * pageSize, page * pageSize)
      .map(([start, end]) => passage(start, end)),
  }
}

/** Chapter-sized summaries and paginated previews; never ship the full graph to the reader. */
export function readChapterThreads(
  bookInput: unknown,
  chapterInput: unknown,
  verseInput: unknown,
  directionInput: unknown,
  votesInput: unknown,
  pageInput: unknown
): ChapterThreads | null {
  const chapter = readChapter(bookInput, chapterInput)
  if (!chapter) return null
  const book = graphBooks.find((item) => item.id === chapter.selectedBook.id)!
  const start = book.chapterStarts[chapter.chapter - 1]
  const end = start + chapter.verses.length
  const verse = verseInput === undefined ? 1 : Number(verseInput)
  if (
    verseInput !== undefined &&
    (typeof verseInput !== 'string' || !/^[1-9]\d*$/.test(verseInput))
  )
    return null
  if (!Number.isInteger(verse) || verse < 1 || verse > chapter.verses.length) return null
  const selected = start + verse - 1
  const direction = threadDirection(directionInput)
  const minVotes = votesInput === 'all' ? -Infinity : 4
  const nodes = chapter.verses.map((_, index) => ({
    verse: index + 1,
    total: 0,
    targets: new Map<number, number>(),
  }))
  const matches: {
    from: number
    start: number
    end: number
    votes: number
    direction: 'outgoing' | 'incoming'
  }[] = []
  const add = (
    here: number,
    from: number,
    to: number,
    last: number,
    votes: number,
    incoming: boolean
  ) => {
    const node = nodes[here - start]
    node.total++
    const firstBook = verseBooks[incoming ? from : to]
    const lastBook = verseBooks[incoming ? from : last]
    for (let b = firstBook; b <= lastBook; b++) node.targets.set(b, (node.targets.get(b) ?? 0) + 1)
    if (here === selected)
      matches.push({
        from,
        start: to,
        end: last,
        votes,
        direction: incoming ? 'incoming' : 'outgoing',
      })
  }
  for (const [source, targets] of Object.entries(connections)) {
    const from = Number(source)
    const outgoing = direction !== 'incoming' && from >= start && from < end
    for (const [to, last, votes] of targets) {
      if (votes < minVotes) continue
      if (outgoing) add(from, from, to, last, votes, false)
      if (direction !== 'outgoing' && to < end && last >= start) {
        // An incoming range connects to every verse it contains, not only its first verse.
        for (let here = Math.max(start, to); here <= Math.min(end - 1, last); here++) {
          if (outgoing && here === from) continue // A self-link appears once in Both.
          add(here, from, to, last, votes, true)
        }
      }
    }
  }
  matches.sort((a, b) => b.votes - a.votes || a.from - b.from || a.start - b.start || a.end - b.end)
  const totalPages = Math.max(1, Math.ceil(matches.length / pageSize))
  const page = Math.min(
    totalPages,
    typeof pageInput === 'string' && /^[1-9]\d*$/.test(pageInput) ? Number(pageInput) : 1
  )
  return {
    book: book.id,
    chapter: chapter.chapter,
    verse,
    direction,
    minVotes: Number.isFinite(minVotes) ? minVotes : null,
    books: graphBooks.map(({ id, name }) => ({ id, name })),
    nodes: nodes.map((node) => ({
      ...node,
      targets: [...node.targets].map(([target, count]) => ({ book: target, count })),
    })),
    total: matches.length,
    page,
    totalPages,
    passages: matches.slice((page - 1) * pageSize, page * pageSize).map((match) => {
      const first = match.direction === 'incoming' ? match.from : match.start
      const last = match.direction === 'incoming' ? match.from : match.end
      const preview = passage(first, last)
      return {
        key: `${match.from}:${match.start}:${match.end}`,
        direction: match.direction,
        votes: match.votes,
        reference: preview.reference,
        text: preview.verses.map((item) => item.text).join(' '),
        verseCount: preview.verseCount,
        chapters: preview.chapters.map((item) => {
          const parsed = readReference(item.reference)!
          return {
            book: parsed.selectedBook.id,
            chapter: parsed.chapter,
            verse: parsed.verse,
            endVerse: parsed.endVerse,
            label: item.reference,
          }
        }),
      }
    }),
  }
}
