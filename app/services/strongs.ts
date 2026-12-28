import { data, lexicon } from './strong_data.js'
import { bibleBooks, chapterVerseCounts, readChapter, readReference } from './bible_reader.js'
import { concordance, indexWords } from '../../shared/concordance.js'
import type { StrongSummary } from '../../shared/strongs.js'

const index = indexWords(lexicon, data.verses)
const { occurrences } = index
const library = concordance(index, { bibleBooks, chapterVerseCounts, readChapter, readReference })
export const { strongEntry, strongEntries, browseStrongs } = library
export function compareWord(entry: StrongSummary, passage: unknown) {
  const context = readReference(passage)
  return context
    ? library.compareWord(entry, passage, strongChapter(context.selectedBook.id, context.chapter))
    : entry
}
export function strongChapter(book: string, chapter: number) {
  const base = readChapter(book, String(chapter))
  if (!base) return {}
  return Object.fromEntries(
    base.verses.map((_, i) => [i + 1, data.verses[`${book}:${chapter}:${i + 1}`]])
  )
}

export const strongsMetrics = {
  entries: lexicon.length,
  hebrew: lexicon.filter((entry) => entry.id.startsWith('H')).length,
  greek: lexicon.filter((entry) => entry.id.startsWith('G')).length,
  used: Object.keys(occurrences).length,
  verses: Object.keys(data.verses).length,
  aligned: Object.values(data.verses).filter((verse) => verse.spans !== null).length,
  occurrences: Object.values(occurrences).reduce((total, refs) => total + refs.length, 0),
}
