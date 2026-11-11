import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import { chapterVerseCounts, readChapter } from '#services/bible_reader'
import { strongChapter } from '#services/strongs'
import {
  isTranslation,
  passageUrl,
  translations,
  type Translation,
} from '../../shared/reader_study.js'

type Verse = { number: number; text: string; heading?: string; footnotes?: string[] }
type TranslationData = {
  copyright: string
  books: { id: string; chapters: { verses: Verse[]; paragraphs: number[] }[] }[]
}
const cache = new Map<Translation, Promise<TranslationData>>()
const paragraphs: Record<string, Record<string, number[]>> = JSON.parse(
  await readFile(app.makePath('resources/bible/scribbles/paragraphs.json'), 'utf8')
)
// BSB supplies section titles for every chapter. Keep these separate from Scripture text,
// and retain each translation's own heading when it already provides one at that verse.
const sectionHeadings = new Map<string, Map<number, string>>()
{
  const source = JSON.parse(
    gunzipSync(await readFile(app.makePath('resources/bible/scribbles/bsb.json.gz'))).toString()
  ) as TranslationData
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

export async function readTranslation(book: unknown, chapter: unknown, code: unknown = 'kjv') {
  if (!isTranslation(code)) return null
  const base = readChapter(book, chapter)
  if (!base) return null
  let books = base.books.map((entry) => ({
    ...entry,
    chapterVerseCounts: chapterVerseCounts[entry.id],
  }))
  let details: Verse[] = base.verses.map((text, index) => ({ number: index + 1, text }))
  let starts = paragraphs[base.selectedBook.id]?.[String(base.chapter)] ?? [1]
  let copyright = 'King James Version · Text from Arul John’s Bible KJV dataset (MIT).'
  if (code !== 'kjv') {
    if (!cache.has(code))
      cache.set(
        code,
        readFile(app.makePath(`resources/bible/scribbles/${code}.json.gz`))
          .then((buffer) => JSON.parse(gunzipSync(buffer).toString()) as TranslationData)
          .catch((error) => {
            cache.delete(code)
            throw error
          })
      )
    const data = await cache.get(code)!
    books = base.books.map((entry) => ({
      ...entry,
      chapterVerseCounts:
        data.books
          .find((translated) => translated.id === entry.id)
          ?.chapters.map((c) => c.verses.length) ?? [],
    }))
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
  return {
    ...base,
    books,
    strongs: code === 'kjv' ? strongChapter(base.selectedBook.id, base.chapter) : undefined,
    verses: details.map((v) => v.text),
    verseNumbers: details.map((v) => v.number),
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
