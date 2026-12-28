import { bereanChapter, bereanSpans } from '#services/berean_words'
import { isTranslation, passageUrl, translations } from '../../shared/reader_study.js'

import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import { loadTranslationData, type TranslationVerse } from '#services/translation_data'
import { chapterVerseCounts, readChapter } from '#services/bible_reader'
import { gunzipSync } from 'node:zlib'
import type { OfflineCatalog } from '../../shared/offline.js'
import type { StrongVerse } from '../../shared/strongs.js'

// The same indexed chapter blocks power the installed and server readers.
async function openWordPack() {
  const index = JSON.parse(await readFile(app.publicPath('assets/reader-index.json'), 'utf8'))
  const [pack, catalog] = await Promise.all([
    readFile(app.publicPath(index.words)),
    readFile(app.publicPath(index.catalog)),
  ])
  const { ranges, translations: editions } = JSON.parse(
    gunzipSync(catalog).toString()
  ) as OfflineCatalog
  const kjv = editions.find((e) => e.code === 'kjv')
  for (const [id, counts] of Object.entries(chapterVerseCounts)) {
    if (!kjv || counts.some((n, i) => kjv.counts[id]?.[i] !== n || !ranges[id + ':' + (i + 1)]))
      throw new Error('Rebuild reader assets for this KJV edition.')
  }
  return (book: string, chapter: number): Record<number, StrongVerse> => {
    const range = ranges[book + ':' + chapter]
    return JSON.parse(gunzipSync(pack.subarray(...range)).toString()).tags
  }
}
let pack: ReturnType<typeof openWordPack> | undefined
async function strongChapter(book: string, chapter: number) {
  pack ??= openWordPack().catch(async (error) => {
    pack = undefined
    if (app.inProduction || error.code !== 'ENOENT') throw error
    const fallback = await import('#services/strongs')
    return fallback.strongChapter
  })
  return (await pack)(book, chapter)
}
const paragraphs: Record<string, Record<string, number[]>> = JSON.parse(
  await readFile(app.makePath('resources/bible/scribbles/paragraphs.json'), 'utf8')
)
// BSB supplies section titles for every chapter. Keep these separate from Scripture text,
// and retain each translation's own heading when it already provides one at that verse.
const sectionHeadings = new Map<string, Map<number, string>>()
{
  const source = await loadTranslationData('bsb')
  for (const book of source.books) {
    book.chapters.forEach((chapter, index) => {
      sectionHeadings.set(
        `${book.id}:${index + 1}`,
        new Map(
          chapter.verses
            .filter((verse) => verse.heading)
            .map((verse) => [verse.number, verse.heading!])
        )
      )
    })
  }
}

const catalog = new Map<string, ReturnType<typeof editionBooks>>()
function editionBooks(data: Awaited<ReturnType<typeof loadTranslationData>>) {
  return data.books.map(({ id, chapters }) => ({
    chapterVerseCounts: chapters.map((c) => c.verses.length),
    chapterVerseNumbers: Object.fromEntries(
      chapters.flatMap((c, index) =>
        c.verses.some((v, i) => v.number !== i + 1)
          ? [[index + 1, c.verses.map((v) => v.number)]]
          : []
      )
    ),
    id,
  }))
}

export async function readTranslation(book: unknown, chapter: unknown, code: unknown = 'kjv') {
  if (!isTranslation(code)) return null
  const base = readChapter(book, chapter)
  if (!base) return null
  let books = base.books.map((entry) => ({
    ...entry,
    chapterVerseCounts: chapterVerseCounts[entry.id],
  }))
  let details: TranslationVerse[] = base.verses.map((text, index) => ({ number: index + 1, text }))
  let starts = paragraphs[base.selectedBook.id]?.[String(base.chapter)] ?? [1]
  let copyright = 'King James Version · Text from Arul John’s Bible KJV dataset (MIT).'
  if (code !== 'kjv') {
    const data = await loadTranslationData(code)
    if (!catalog.has(code)) catalog.set(code, editionBooks(data))
    const edition = catalog.get(code)!
    books = base.books.map((entry) => ({ ...entry, ...edition.find((b) => b.id === entry.id)! }))
    const selected = data.books.find((b) => b.id === base.selectedBook.id)?.chapters[
      base.chapter - 1
    ]
    if (!selected) return null
    details = selected.verses
    starts = selected.paragraphs
    copyright = data.copyright
  }
  const headings = sectionHeadings.get(`${base.selectedBook.id}:${base.chapter}`)
  details = details.map((verse) => {
    const heading = verse.heading || headings?.get(verse.number)
    return heading ? { ...verse, heading } : verse
  })
  const navigation = (link: typeof base.next) => {
    if (!link) return null
    const query = new URL(link.href, 'http://local').searchParams
    return {
      label: link.label,
      href: passageUrl(query.get('book')!, Number(query.get('chapter')), code),
    }
  }
  const berean = code === 'bsb' ? bereanChapter(base.selectedBook.id, base.chapter) : null
  return {
    ...base,
    books,
    bereanSpans: berean
      ? Object.fromEntries(
          details.map((verse) => [verse.number, bereanSpans(verse, berean[verse.number - 1] ?? [])])
        )
      : undefined,
    strongs: code === 'kjv' ? await strongChapter(base.selectedBook.id, base.chapter) : undefined,
    verses: details.map((v) => v.text),
    verseNumbers: details.map((v) => v.number),
    canonicalVerseCount: base.verses.length,
    verseDetails: details,
    paragraphStarts: [
      ...new Set([...starts, ...details.filter((v) => v.heading).map((v) => v.number)]),
    ].sort((a, b) => a - b),
    translation: code,
    translationName: translations.find((v) => v.code === code)!.name,
    copyright,
    previous: navigation(base.previous),
    next: navigation(base.next),
  }
}
