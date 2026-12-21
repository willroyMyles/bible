export type BibleBook = {
  id: string
  name: string
  testament: string
  chapters: string[][]
}

export function parseScriptureReference(reference: unknown) {
  if (typeof reference !== 'string') return null
  const match = reference.trim().match(/^(.+?)\s+([1-9]\d*):([1-9]\d*)(?:[-–]([1-9]\d*))?$/)
  if (!match) return null
  const name = match[1].replace(/\s+/g, ' ').toLowerCase()

  return {
    name: name === 'psalm' ? 'psalms' : name,
    chapter: match[2],
    verse: match[3],
    endVerse: match[4] ?? match[3],
  }
}

export function scriptureReader(books: BibleBook[]) {
  const bibleBooks = books.map(({ id, name, testament, chapters }) => ({
    id,
    name,
    testament,
    chapterCount: chapters.length,
  }))

  const chapterVerseCounts = Object.fromEntries(
    books.map((book) => [book.id, book.chapters.map((verses) => verses.length)])
  )

  function chapterLink(book: BibleBook, chapter: number) {
    return {
      label: `${book.name} ${chapter}`,
      href: `/bible?book=${book.id}&chapter=${chapter}`,
    }
  }

  function readChapter(bookId: unknown = 'genesis', chapterInput: unknown = '1') {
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

  function readReference(reference: unknown) {
    const parsed = parseScriptureReference(reference)
    if (!parsed) return null
    const book = books.find((entry) => entry.name.toLowerCase() === parsed.name)
    if (!book) return null
    const chapter = readChapter(book.id, parsed.chapter)
    const verse = Number(parsed.verse)
    const endVerse = Number(parsed.endVerse)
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

  return { bibleBooks, chapterVerseCounts, readChapter, readReference }
}
export type ScriptureReader = ReturnType<typeof scriptureReader>
