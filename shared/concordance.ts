import { passageLabel, passageUrl, type Translation } from './reader_study.js'
import {
  normalizeStrongId,
  type ConcordanceProps,
  type StrongSummary,
  type StrongEntry,
  type StrongVerse,
} from './strongs.js'
import type { ScriptureReader } from './scripture_reader.js'

type Occurrence = [reference: string, phrases: string[], sourceDiffers: boolean]
export function indexWords(lexicon: StrongEntry[], verses: Record<string, StrongVerse>) {
  const occurrences: Record<string, Occurrence[]> = {}
  const phrases = new Map<string, Set<string>>()
  for (const [reference, verse] of Object.entries(verses)) {
    const words = new Map<string, Set<string>>()
    for (const word of verse.words)
      for (const id of word.ids) {
        if (!words.has(id)) words.set(id, new Set())
        words.get(id)!.add(word.text || '(not separately translated)')
        if (!phrases.has(id)) phrases.set(id, new Set())
        if (word.text) phrases.get(id)!.add(word.text)
      }
    for (const [id, renderings] of words)
      (occurrences[id] ??= []).push([reference, [...renderings], verse.spans === null])
  }
  return {
    lexicon,
    occurrences,
    phrases: Object.fromEntries([...phrases].map(([id, set]) => [id, [...set]])),
  }
}

export function concordance(
  { lexicon, occurrences, phrases }: ReturnType<typeof indexWords>,
  { bibleBooks, readChapter, readReference }: ScriptureReader
) {
  const ids = new Set(lexicon.map((e) => e.id))
  const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const entries: StrongSummary[] = lexicon.map((entry) => ({
    ...entry,
    verseCount: occurrences[entry.id]?.length ?? 0,
    originIds: entry.derivation
      .match(/\b[HG]\d+\b/g)
      ?.filter((id) => id !== entry.id && ids.has(id)),
  }))

  const byId = new Map(entries.map((entry) => [entry.id, entry]))
  const searchable = new Map(
    entries.map((e) => [
      e.id,
      fold(
        [
          e.id,
          e.lemma,
          e.transliteration,
          e.definition,
          e.derivation,
          e.renderings,
          ...(e.stepBible?.senses.flatMap((sense) => [
            sense.id,
            sense.lemma,
            sense.transliteration ?? '',
            sense.gloss ?? '',
            sense.definition,
            sense.partOfSpeech ?? '',
          ]) ?? []),
          ...(phrases[e.id] ?? []),
        ].join(' ')
      ),
    ])
  )

  function strongEntries() {
    return byId.values()
  }

  function strongEntry(input: string) {
    const id = normalizeStrongId(input)
    return id ? (byId.get(id) ?? null) : null
  }

  // Prefer the closest other tagged verse in this chapter. Use only verified
  // KJV offsets, and exclude the entire passage the reader is studying.
  function compareWord(
    entry: StrongSummary,
    passage: unknown,
    words: Record<number, StrongVerse>
  ): StrongSummary {
    const context = readReference(passage)
    if (!context) return entry
    const { selectedBook, chapter, verse, endVerse, verses } = context
    for (let distance = 1; distance < verses.length; distance++) {
      for (const number of [endVerse + distance, verse - distance]) {
        const spans = words[number]?.spans?.filter((span) => span.ids.includes(entry.id))
        if (spans?.length)
          return {
            ...entry,
            comparison: {
              reference: passageLabel(selectedBook.id, chapter, number),
              text: verses[number - 1],
              spans,
            },
          }
      }
    }
    return entry
  }

  function browseStrongs(input: {
    query: string
    id: string
    language: string
    book: string
    page: number
    passage: string
    translation?: Translation
  }): ConcordanceProps {
    const { query, language, book } = input
    const selected = strongEntry(input.id)
    const context = readReference(input.passage)
    const translation = input.translation ?? 'kjv'
    const passage = context
      ? {
          label: passageLabel(
            context.selectedBook.id,
            context.chapter,
            context.verse,
            context.endVerse
          ),
          href: passageUrl(
            context.selectedBook.id,
            context.chapter,
            translation,
            context.verse,
            context.endVerse
          ),
          translation,
        }
      : null
    const selectedRefs = selected ? (occurrences[selected.id] ?? []) : []
    const books = bibleBooks
      .map((b) => ({
        id: b.id,
        name: b.name,
        count: selectedRefs.filter((r) => r[0].startsWith(`${b.id}:`)).length,
      }))
      .filter((b) => b.count)
    const exact = normalizeStrongId(query)
    const matching = entries.filter(
      (e) =>
        (!language || e.id.startsWith(language)) &&
        (!query ||
          (exact
            ? e.id === exact
            : fold(query)
                .split(/\s+/)
                .every((term) => searchable.get(e.id)!.includes(term))))
    )
    const refs = selectedRefs.filter((ref) => !book || ref[0].startsWith(`${book}:`))
    const total = selected ? refs.length : matching.length
    const pages = Math.max(1, Math.ceil(total / 25))
    const page = Math.max(1, Math.min(pages, input.page))
    const start = (page - 1) * 25
    return {
      query,
      language,
      book,
      page,
      pages,
      total,
      passage,
      selected,
      books,
      entries: selected ? [] : matching.slice(start, start + 25),
      occurrences: selected
        ? refs.slice(start, start + 25).map(([ref, renderings, sourceDiffers]) => {
            const [bookId, c, v] = ref.split(':')
            const chapter = readChapter(bookId, c)!
            return {
              reference: `${chapter.selectedBook.name} ${c}:${v}`,
              href: `/bible?book=${bookId}&chapter=${c}&translation=kjv&verse=${v}#verse-${v}`,
              text: chapter.verses[Number(v) - 1],
              phrases: renderings,
              sourceDiffers,
            }
          })
        : [],
    }
  }

  return { strongEntry, strongEntries, browseStrongs, compareWord }
}
