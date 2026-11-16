import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'

type BibleBook = {
  id: string
  name: string
  testament: string
  chapters: string[][]
}

// Keep the full text on the server; each page receives only its selected chapter.
const books: BibleBook[] = JSON.parse(
  await readFile(app.makePath('resources/bible/kjv.json'), 'utf8')
)

export const bibleBooks = books.map(({ id, name, testament, chapters }) => ({
  id,
  name,
  testament,
  chapterCount: chapters.length,
}))

export const chapterVerseCounts = Object.fromEntries(
  books.map((book) => [book.id, book.chapters.map((verses) => verses.length)])
)

function chapterLink(book: BibleBook, chapter: number) {
  return {
    label: `${book.name} ${chapter}`,
    href: `/bible?book=${book.id}&chapter=${chapter}`,
  }
}

export function readChapter(bookId: unknown = 'genesis', chapterInput: unknown = '1') {
  if (typeof bookId !== 'string' || typeof chapterInput !== 'string') return null
  if (!/^[1-9]\d*$/.test(chapterInput)) return null
  const index = books.findIndex((book) => book.id === bookId)
  const book = books[index]
  const chapter = Number(chapterInput)
  if (!book || chapter > book.chapters.length) return null

  return {
    books: bibleBooks,
    selectedBook: bibleBooks[index],
    chapter,
    verses: book.chapters[chapter - 1],
    previous:
      chapter > 1
        ? chapterLink(book, chapter - 1)
        : index > 0
          ? chapterLink(books[index - 1], books[index - 1].chapters.length)
          : null,
    next:
      chapter < book.chapters.length
        ? chapterLink(book, chapter + 1)
        : index < books.length - 1
          ? chapterLink(books[index + 1], 1)
          : null,
  }
}

export function readReference(reference: unknown) {
  if (typeof reference !== 'string') return null
  const match = reference.trim().match(/^(.+?)\s+([1-9]\d*):([1-9]\d*)(?:[-–]([1-9]\d*))?$/)
  if (!match) return null
  const name = match[1].replace(/\s+/g, ' ').toLowerCase()
  const book = books.find(
    (entry) => entry.name.toLowerCase() === (name === 'psalm' ? 'psalms' : name)
  )
  if (!book) return null
  const chapter = readChapter(book.id, match[2])
  const verse = Number(match[3])
  const endVerse = Number(match[4] ?? match[3])
  if (
    !chapter ||
    verse > chapter.verses.length ||
    endVerse < verse ||
    endVerse > chapter.verses.length
  ) {
    return null
  }
  return { ...chapter, verse, endVerse }
}

/** A bounded preview of full-text matches; the canonical text stays server-side. */
export function searchScripture(query: string, limit = 6) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  const results: { book: string; chapter: number; verse: number; label: string; text: string }[] =
    []
  for (const book of books) {
    for (const [c, verses] of book.chapters.entries()) {
      for (const [v, text] of verses.entries()) {
        if (terms.every((term) => text.toLowerCase().includes(term))) {
          results.push({
            book: book.id,
            chapter: c + 1,
            verse: v + 1,
            label: `${book.name} ${c + 1}:${v + 1}`,
            text,
          })
          if (results.length === limit) return results
        }
      }
    }
  }
  return results
}
