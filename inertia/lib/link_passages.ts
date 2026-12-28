import { bookCatalog } from '../../shared/bible_catalog.js'
import {
  isTranslation,
  passageLabel,
  passageUrl,
  type Translation,
} from '../../shared/reader_study.js'
import { scriptureParts } from '../../shared/scripture_links.js'
import { parseScriptureReference } from '../../shared/scripture_reader.js'
import type { ResolvedLink } from './study_links'

type Edition = Translation | 'esv'

export type LinkPassage = {
  title: string
  href: string
  translation: Edition
  start?: number
  end?: number
  fallback?: string
  label?: string
}

function edition(value?: string | null): Edition {
  const code = value?.toLowerCase()
  return code === 'esv' || isTranslation(code) ? code : 'kjv'
}

function passage(
  book: string,
  chapter: number,
  translation: Edition,
  start?: number,
  end?: number
): LinkPassage {
  return {
    title: passageLabel(book, chapter, start, end),
    href: passageUrl(book, chapter, translation, start, end),
    translation,
    start,
    end,
  }
}

function reference(text: string, translation: Edition) {
  const ref = parseScriptureReference(text)
  if (!ref) return
  const book = bookCatalog.find((b) => b.name.toLowerCase() === ref.name)
  if (!book || Number(ref.chapter) > book.chapters || Number(ref.endVerse) < Number(ref.verse))
    return
  return passage(book.id, Number(ref.chapter), translation, Number(ref.verse), Number(ref.endVerse))
}

export function readerPassage(params: URLSearchParams, allowChapter: boolean) {
  const translation = edition(params.get('translation'))
  const ref = params.get('reference')
  if (ref) return reference(ref, translation)
  const book = bookCatalog.find((b) => b.id === params.get('book'))
  const chapter = Number(params.get('chapter'))
  const start = Number(params.get('verse')) || undefined
  const end = Number(params.get('endVerse')) || start
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) return
  if (!start && !allowChapter) return
  return passage(book.id, chapter, translation, start, end)
}

// Cross-reference titles can span chapter boundaries, while the reader loads one chapter at a time.
function connectedPassages(text: string, translation: Edition): LinkPassage[] {
  const single = reference(text, translation)
  if (single) return [single]
  const [from, to] = text.split('–')
  const first = parseScriptureReference(from)
  if (!first || !to) return []
  const last = parseScriptureReference(/^\d+:/.test(to) ? first.name + ' ' + to : to)
  if (!last) return []
  const startBook = bookCatalog.findIndex((b) => b.name.toLowerCase() === first.name)
  const endBook = bookCatalog.findIndex((b) => b.name.toLowerCase() === last.name)
  if (startBook < 0 || endBook < startBook) return []
  const result: LinkPassage[] = []
  for (let i = startBook; i <= endBook; i++) {
    const book = bookCatalog[i]
    const start = i === startBook ? Number(first.chapter) : 1
    const end = i === endBook ? Number(last.chapter) : book.chapters
    if (end > book.chapters || start > end) return []
    for (let chapter = start; chapter <= end; chapter++) {
      const verse = !result.length ? Number(first.verse) : 1
      const through = i === endBook && chapter === end ? Number(last.verse) : undefined
      const part = passage(book.id, chapter, translation, verse, through)
      if (!through) part.title += '–end'
      result.push(part)
    }
  }
  return result
}

export function linkReading(item: ResolvedLink) {
  const passages: LinkPassage[] = []
  const href = item.passage?.href ?? item.href
  const params = new URL(href, 'https://bible.local').searchParams
  let detail = item.detail
  if (item.kind === 'Cross-reference') {
    const [source, target] = item.title.split(/ [←→] /)
    const translation = edition(params.get('translation'))
    const origin = reference(params.get('verse') ?? source, translation)
    if (origin) passages.push(origin)
    const related = target ? connectedPassages(target, translation) : []
    if (related.length) {
      related[0].fallback = detail
      passages.push(...related.filter((part) => part.href !== origin?.href))
      detail = ''
    }
    return { passages, detail }
  }
  const context = params.get('passage') ?? params.get('reference') ?? params.get('verse')
  const linked = href.startsWith('/bible?')
    ? readerPassage(params, item.kind === 'Passage')
    : href.startsWith('/') && context
      ? reference(context, edition(params.get('translation')))
      : undefined
  if (linked) {
    linked.fallback = item.quote
    // A saved passage may carry either a search preview or the reader's own bookmark label.
    if (item.kind === 'Passage') {
      linked.label = detail
      detail = ''
    }
    passages.push(linked)
  }
  if (!passages.length && item.quote) detail = [item.quote, detail].filter(Boolean).join('\n\n')

  // Link-only sermon inserts include the edition in parentheses. Plain citations use KJV.
  const parts = scriptureParts(item.title + '\n' + detail)
  const seen = new Set(passages.map((p) => p.href))
  for (let i = 1; i < parts.length; i += 2) {
    const code = parts[i + 1].match(/^\s*\(([\w-]+)\)/)?.[1]
    const citation = reference(parts[i], edition(code))
    if (!citation || (!code && citation.title === linked?.title) || seen.has(citation.href))
      continue
    seen.add(citation.href)
    passages.push(citation)
  }
  return { passages, detail }
}
