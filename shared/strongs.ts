export type StrongSense = {
  id: string
  language: 'hebrew' | 'aramaic' | 'greek'
  lemma: string
  transliteration: string | null
  partOfSpeech: string | null
  gloss: string | null
  definition: string
}

export type StepBibleEntry = {
  id: string
  language: StrongSense['language']
  senses: StrongSense[]
}

export type StrongEntry = {
  id: string
  lemma: string
  language: string
  transliteration: string
  pronunciation: string
  definition: string
  derivation: string
  renderings: string
  dictionarySource?: 'stepbible'
  stepBible?: StepBibleEntry
}
export type StrongVerse = {
  words: { text: string; ids: string[] }[]
  spans: WordSpan[] | null
  sourceText: string
}
export type StrongSummary = StrongEntry & {
  verseCount: number
  originIds?: string[]
  comparison?: { reference: string; text: string; spans: WordSpan[] }
}
export type StrongOccurrence = {
  reference: string
  href: string
  text: string
  phrases: string[]
  sourceDiffers: boolean
}
export type ConcordanceProps = {
  query: string
  language: string
  book: string
  page: number
  pages: number
  total: number
  entries: StrongSummary[]
  selected: StrongSummary | null
  occurrences: StrongOccurrence[]
  books: { id: string; name: string; count: number }[]
  passage: { label: string; href: string; translation: string } | null
}

export function normalizeStrongId(value: string) {
  const match = /^([HG])0*([1-9]\d{0,4})$/i.exec(value.trim())
  return match ? `${match[1].toUpperCase()}${Number(match[2])}` : null
}

export type VerseWord = {
  id: string | null
  language: StrongSense['language']
  text: string
  transliteration: string | null
  gloss: string | null
  parsing: string | null
}
export type WordSpan = { start: number; end: number; ids: string[]; position?: number }
