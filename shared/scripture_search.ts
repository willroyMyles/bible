import { passageLabel, passageUrl, type Translation } from './reader_study.js'
import type { SearchResult } from './global_search.js'

type Chapter = string[] | { verses: { number: number; text: string }[] }
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()

export function passagePreview(
  verses: { number: number; text: string }[],
  start?: number,
  end?: number
) {
  const selected = start
    ? verses.filter((v) => v.number >= start && v.number <= (end ?? start))
    : verses
  return (
    selected
      .slice(0, 3)
      .map((v) => v.text)
      .join(' ') + (selected.length > 3 ? ' …' : '')
  )
}

export function crossReferenceLink(
  counts: Record<string, number[]>,
  book: string,
  chapter: number,
  verse?: number
) {
  if (!verse || verse > (counts[book]?.[chapter - 1] ?? 0)) return
  return '/cross-references?verse=' + encodeURIComponent(passageLabel(book, chapter, verse))
}

// Keep separate bounded lists so early partial matches cannot hide a later exact phrase.
export function scriptureMatches(
  books: { id: string; chapters: Chapter[] }[],
  query: string,
  translation: Translation,
  canonicalCounts: Record<string, number[]>,
  limit = 6
) {
  const phrase = normalize(query)
  if (!phrase) return []
  const terms = phrase.split(' ')
  const exact: SearchResult[] = []
  const partial: SearchResult[] = []
  for (const book of books) {
    for (const [index, chapter] of book.chapters.entries()) {
      const verses = Array.isArray(chapter) ? chapter : chapter.verses
      for (const [position, verse] of verses.entries()) {
        const text = typeof verse === 'string' ? verse : verse.text
        const lower = text.toLowerCase()
        if (!terms.every((term) => lower.includes(term))) continue
        const target = (' ' + normalize(text) + ' ').includes(' ' + phrase + ' ') ? exact : partial
        if (target.length >= limit) continue
        const number = typeof verse === 'string' ? position + 1 : verse.number
        const title = passageLabel(book.id, index + 1, number)
        target.push({
          id: title,
          title,
          detail: text,
          href: passageUrl(book.id, index + 1, translation, number),
          crossHref: crossReferenceLink(canonicalCounts, book.id, index + 1, number),
        })
        if (exact.length >= limit) return exact
      }
    }
  }
  return exact.concat(partial).slice(0, limit)
}
