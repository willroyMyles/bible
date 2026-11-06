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
