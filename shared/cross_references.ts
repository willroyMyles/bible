import { directedEdges, threadFilters, type ChapterThreads } from './reader_threads.js'
import type { ScriptureReader } from './scripture_reader.js'

import type { OfflineEdition } from './offline.js'

type Connection = [start: number, end: number, votes: number]
export type Connections = Record<string, Connection[]>

export function crossReferences(
  {
    bibleBooks,
    readChapter,
    readReference,
  }: Pick<ScriptureReader, 'bibleBooks' | 'readChapter' | 'readReference'>,
  connections: Connections
) {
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
  const graphBooks = bibleBooks.map((book) => {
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
  const graphEdges = Object.entries(connections).flatMap(([source, targets]) =>
    targets.map(([start, end, votes]) => [Number(source), start, end, votes] as const)
  )
  function browseReferenceList(input: Record<string, unknown>) {
    const filters = threadFilters(input.direction, input.votes)
    const scope = referenceScope(input.verse, input.book, input.chapter, filters)
    return {
      ...browseCrossReferences(input.verse, input.testament, input.page, scope.edges),
      ...selectionFor(scope),
      filters,
    }
  }
  function browseReferenceGraph(
    reference: unknown,
    book: unknown,
    page: unknown,
    chapter?: unknown,
    direction?: unknown,
    votes?: unknown
  ) {
    const filters = threadFilters(direction, votes)
    const scope = referenceScope(reference, book, chapter, filters)
    const result = browseCrossReferences(reference, 'all', page, scope.edges)
    return {
      ...result,
      ...selectionFor(scope),
      filters,
      books: graphBooks,
      sourceId: result.source ? ids.get(result.source.reference)! : null,
      totalConnections: graphEdges.length,
    }
  }

  function referenceScope(
    reference: unknown,
    bookInput: unknown,
    chapterInput: unknown,
    filters = threadFilters(undefined, undefined)
  ) {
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
          : directedEdges(graphEdges, start, end!, filters)
    return { book, chapter, edges }
  }

  function browseReferenceSelection(reference: unknown, bookInput: unknown, chapterInput: unknown) {
    return selectionFor(referenceScope(reference, bookInput, chapterInput))
  }

  function selectionFor({ book, chapter, edges }: ReturnType<typeof referenceScope>) {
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

  function browseBookReferences(
    reference: unknown,
    book: unknown,
    chapter: unknown,
    targetInput: unknown,
    pageInput: unknown,
    direction?: unknown,
    votes?: unknown
  ) {
    const target = graphBooks.find((entry) => entry.id === targetInput)
    const { edges } = referenceScope(reference, book, chapter, threadFilters(direction, votes))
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
      references: matches
        .slice((page - 1) * pageSize, page * pageSize)
        .map(([from, start, end, , incoming]) => ({
          incoming: !!incoming,
          source: verses[from].reference,
          // Split ranges at chapter boundaries so every preview opens valid, highlighted verses.
          chapters: passage(Math.max(start, target!.start), Math.min(end, target!.end - 1))
            .chapters,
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

  function browseCrossReferences(
    referenceInput: unknown,
    testamentInput: unknown,
    pageInput: unknown,
    graphScope?: ReturnType<typeof directedEdges>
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
    const all =
      id === undefined
        ? []
        : graphScope
          ? rank(graphScope).map(
              ([, start, end, votes, incoming]) => [start, end, votes, incoming] as const
            )
          : (connections[id] ?? [])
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
        .map(([start, end, votes, incoming]) => ({
          ...passage(start, end),
          votes,
          direction: incoming ? 'incoming' : 'outgoing',
        })),
    }
  }

  function rank(edges: ReturnType<typeof directedEdges>) {
    return edges.sort(
      (a, b) =>
        b[3] - a[3] || (a[4] ? a[1] : a[0]) - (b[4] ? b[1] : b[0]) || a[1] - b[1] || a[2] - b[2]
    )
  }

  /** Chapter-sized summaries and paginated previews; never ship the full graph to the reader. */
  function readChapterThreads(
    bookInput: unknown,
    chapterInput: unknown,
    verseInput: unknown,
    directionInput: unknown,
    votesInput: unknown,
    pageInput: unknown,
    edition?: OfflineEdition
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
    const filters = threadFilters(directionInput, votesInput === 'all' ? 'all' : 'supported')
    const nodes = chapter.verses.map((_, index) => ({
      verse: index + 1,
      total: 0,
      targets: new Map<number, number>(),
    }))
    const edges = directedEdges(graphEdges, start, end, filters)
    for (const [here, first, last] of edges) {
      const node = nodes[here - start]
      node.total++
      for (let b = verseBooks[first]; b <= verseBooks[last]; b++)
        node.targets.set(b, (node.targets.get(b) ?? 0) + 1)
    }
    const matches = rank(edges.filter(([here]) => here === selected))
    const totalPages = Math.max(1, Math.ceil(matches.length / pageSize))
    const page = Math.min(
      totalPages,
      typeof pageInput === 'string' && /^[1-9]\d*$/.test(pageInput) ? Number(pageInput) : 1
    )
    return {
      book: book.id,
      chapter: chapter.chapter,
      verse,
      direction: filters.direction,
      minVotes: filters.votes === 'supported' ? 4 : null,
      books: graphBooks.map(({ id, name }) => ({ id, name })),
      nodes: nodes.map((node) => ({
        ...node,
        targets: [...node.targets].map(([target, count]) => ({ book: target, count })),
      })),
      total: matches.length,
      page,
      totalPages,
      passages: matches
        .slice((page - 1) * pageSize, page * pageSize)
        .map(([, first, last, votes, incoming], index) => {
          const preview = passage(first, last)
          // Fall back as a unit so an omitted verse never splices two editions into one quote.
          const translated =
            edition &&
            preview.verses.map((item, offset) => {
              const id = graphBooks[verseBooks[first + offset]].id
              const translatedChapter = edition.books.find((b) => b.id === id)?.chapters[
                item.chapter - 1
              ]
              return translatedChapter?.verses.find((v) => v.number === item.number)?.text
            })
          const fallback = !!translated && !translated.every(Boolean)
          return {
            key: `${page}:${index}:${first}:${last}`,
            direction: incoming ? 'incoming' : 'outgoing',
            votes,
            reference: preview.reference,
            fallback,
            text:
              translated && !fallback
                ? translated.join(' ')
                : preview.verses.map((item) => item.text).join(' '),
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

  return {
    graphBooks,
    graphEdges,
    browseReferenceList,
    browseReferenceGraph,
    browseReferenceSelection,
    browseBookReferences,
    browseCrossReferences,
    readChapterThreads,
  }
}
