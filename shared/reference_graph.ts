import type { graphBooks } from '../app/services/bible_cross_references.js'

export type GraphBook = (typeof graphBooks)[number]
export type GraphEdge = readonly [
  source: number,
  start: number,
  end: number,
  votes?: number,
  incoming?: true,
]
export type GraphNode = { number: number; total: number; targets: Map<number, number> }

export function bookColor(index: number) {
  return `hsl(${Math.round(25 + (index / 65) * 265)} 48% 52%)`
}

/** Aggregate passages once per destination book, including ranges crossing book boundaries. */
export function expandGraphBook(
  books: GraphBook[],
  book: GraphBook,
  edges: readonly GraphEdge[],
  chapter: number | null
) {
  const makeNode = (index: number): GraphNode => ({
    number: index + 1,
    total: 0,
    targets: new Map(),
  })
  const chapters = book.chapterStarts.map((_, index) => makeNode(index))
  const chapterStart = chapter ? book.chapterStarts[chapter - 1] : book.start
  const chapterEnd = chapter ? (book.chapterStarts[chapter] ?? book.end) : book.start
  const verses = Array.from({ length: chapterEnd - chapterStart }, (_, index) => makeNode(index))
  const sourceChapters = new Uint8Array(book.end - book.start)
  book.chapterStarts.forEach((start, index) => {
    sourceChapters.fill(
      index,
      start - book.start,
      (book.chapterStarts[index + 1] ?? book.end) - book.start
    )
  })
  const targetBooks = new Uint8Array(books.at(-1)!.end)
  books.forEach((target, index) => targetBooks.fill(index, target.start, target.end))
  for (const [source, start, end] of edges) {
    if (source < book.start || source >= book.end) continue
    const chapterNode = chapters[sourceChapters[source - book.start]]
    const verseNode =
      source >= chapterStart && source < chapterEnd ? verses[source - chapterStart] : null
    chapterNode.total++
    if (verseNode) verseNode.total++
    for (let target = targetBooks[start]; target <= targetBooks[end]; target++) {
      chapterNode.targets.set(target, (chapterNode.targets.get(target) ?? 0) + 1)
      if (verseNode) verseNode.targets.set(target, (verseNode.targets.get(target) ?? 0) + 1)
    }
  }
  return { chapters, verses }
}
