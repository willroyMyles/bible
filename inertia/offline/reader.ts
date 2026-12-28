import {
  scriptureMatches,
  passagePreview,
  crossReferenceLink,
} from '../../shared/scripture_search.js'
import { parseScriptureReference } from '../../shared/scripture_reader.js'
import { threadDirection } from '../../shared/reader_threads.js'
import { parsePassageQuery } from '../../shared/passage_query.js'
import { passageLabel, passageUrl, type Translation } from '../../shared/reader_study.js'
import type { SearchResponse, SearchResult } from '../../shared/global_search.js'
import type { OfflineCatalog, OfflineEdition } from '../../shared/offline.js'

export function offlineReader(catalog: OfflineCatalog, edition: OfflineEdition, code: Translation) {
  const version = catalog.translations.find((t) => t.code === code)!
  const canonical = catalog.translations.find((t) => t.code === 'kjv')!
  const books = catalog.books.map((book) => ({
    ...book,
    chapterVerseCounts: version.counts[book.id],
    chapterVerseNumbers: Object.fromEntries(
      version.counts[book.id].flatMap((_, i) => {
        const numbers = version.exceptions[`${book.id}:${i + 1}`]
        return numbers ? [[i + 1, numbers]] : []
      })
    ),
  }))

  function read(params: URLSearchParams) {
    const reference = params.get('reference')
    const match = parseScriptureReference(reference)
    if (reference !== null && !match) return null
    const index = books.findIndex((book) =>
      match ? book.name.toLowerCase() === match.name : book.id === (params.get('book') ?? 'genesis')
    )
    const book = books[index]
    const chapter = Number(match?.chapter ?? params.get('chapter') ?? 1)
    const selected = book && edition.books.find((b) => b.id === book.id)?.chapters[chapter - 1]
    if (!selected) return null
    const first = match?.verse ?? params.get('verse')
    const last = match?.endVerse ?? params.get('endVerse') ?? first
    const verse = first === null ? undefined : Number(first)
    const endVerse = last === null ? undefined : Number(last)
    const verseNumbers = selected.verses.map((v) => v.number)
    const canonicalVerseCount = canonical.counts[book.id][chapter - 1]
    const missing =
      verse !== undefined && (!verseNumbers.includes(verse) || !verseNumbers.includes(endVerse!))
    if (
      endVerse !== undefined &&
      (!verse ||
        !Number.isInteger(verse) ||
        !Number.isInteger(endVerse) ||
        verse < 1 ||
        endVerse < verse ||
        (missing && (code === 'kjv' || endVerse > canonicalVerseCount)))
    )
      return null

    const threads = params.has('threads') ? threadDirection(params.get('threads')) : null
    const threadVerse = Number(params.get('threadVerse') ?? verse ?? 1)
    if (
      params.has('threadVerse') &&
      (!Number.isInteger(threadVerse) || threadVerse < 1 || threadVerse > canonicalVerseCount)
    )
      return null

    function link(target: typeof book | undefined, number: number) {
      return target
        ? {
            label: passageLabel(target.id, number),
            href: passageUrl(target.id, number, code),
          }
        : null
    }
    return {
      books,
      selectedBook: book,
      chapter,
      threads,
      threadVerse,
      verse: verse ?? (threads && verseNumbers.includes(threadVerse) ? threadVerse : undefined),
      endVerse,
      unavailable: missing ? { verse, endVerse } : undefined,
      previous:
        chapter > 1
          ? link(book, chapter - 1)
          : link(books[index - 1], books[index - 1]?.chapterCount),
      next: chapter < book.chapterCount ? link(book, chapter + 1) : link(books[index + 1], 1),
      translation: code,
      translationName: version.name,
      copyright: edition.copyright,
      verseDetails: selected.verses,
      verses: selected.verses.map((v) => v.text),
      verseNumbers,
      paragraphStarts: [
        ...new Set([
          ...selected.paragraphs,
          ...selected.verses.filter((v) => v.heading).map((v) => v.number),
        ]),
      ].sort((a, b) => a - b),
      canonicalVerseCount,
    }
  }

  function search(query: string): SearchResponse {
    const groups: SearchResponse['groups'] = []
    const match = parsePassageQuery(query)
    if (match) {
      const results: SearchResult[] = []
      const chapter = Number(match.chapterText ?? 1)
      const verse = match.verseText ? Number(match.verseText) : undefined
      const end = match.endText ? Number(match.endText) : verse
      for (const book of books.filter((b) => match.matches(b.name)).slice(0, 5)) {
        const verses = edition.books.find((b) => b.id === book.id)?.chapters[chapter - 1]?.verses
        if (
          !verses ||
          (verse !== undefined &&
            (end! < verse ||
              !verses.some((v) => v.number === verse) ||
              !verses.some((v) => v.number === end)))
        )
          continue
        results.push({
          id: 'jump-' + book.id,
          title: passageLabel(book.id, chapter, verse, end),
          preview: passagePreview(verses, verse, end),
          detail: 'Jump to passage · ' + code.toUpperCase(),
          href: passageUrl(book.id, chapter, code, verse, end),
          crossHref: crossReferenceLink(canonical.counts, book.id, chapter, verse),
        })
      }
      if (results.length) groups.push({ label: 'Jump to passage', results })
    }
    const results = scriptureMatches(edition.books, query, code, canonical.counts)
    if (results.length) groups.push({ label: 'Bible · ' + code.toUpperCase(), results })
    return { groups, unavailable: [] }
  }
  return { read, search, edition }
}
