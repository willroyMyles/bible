import { passageLabel, passageUrl, type Translation } from '../../shared/reader_study.js'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import app from '@adonisjs/core/services/app'
import { bibleBooks, readChapter, readReference } from '#services/bible_reader'
import {
  normalizeStrongId,
  type ConcordanceProps,
  type StrongEntry,
  type StrongSummary,
  type StrongVerse,
  type StepBibleEntry,
} from '../../shared/strongs.js'

const manifest = JSON.parse(
  await readFile(app.makePath('resources/bible/strongs/source.json'), 'utf8')
) as { canonicalKjvSha256: string }
const kjvHash = createHash('sha256')
  .update(await readFile(app.makePath('resources/bible/kjv.json')))
  .digest('hex')
if (kjvHash !== manifest.canonicalKjvSha256)
  throw new Error(
    'KJV text changed. Rebuild the Strong’s concordance with scripts/import-strongs.py before serving word links.'
  )
const data = JSON.parse(
  gunzipSync(await readFile(app.makePath('resources/bible/strongs/concordance.json.gz'))).toString()
) as { entries: Record<string, StrongEntry>; verses: Record<string, StrongVerse> }
const stepManifest = JSON.parse(
  await readFile(app.makePath('resources/bible/stepbible/source.json'), 'utf8')
) as { output: string; outputSha256: string; entries: number }
const stepBytes = await readFile(app.makePath(`resources/bible/stepbible/${stepManifest.output}`))
if (createHash('sha256').update(stepBytes).digest('hex') !== stepManifest.outputSha256)
  throw new Error('STEPBible lexicon checksum mismatch; rebuild with scripts/import-stepbible.mjs')
const stepData = JSON.parse(gunzipSync(stepBytes).toString()) as {
  entries: Record<string, StepBibleEntry>
}
if (Object.keys(stepData.entries).length !== stepManifest.entries)
  throw new Error('Incomplete STEPBible lexicon snapshot')
// Preserve every historical definition and KJV tag; enrich by base ID only.
for (const [id, stepBible] of Object.entries(stepData.entries)) {
  const first = stepBible.senses[0]
  const existing = data.entries[id]
  data.entries[id] = {
    ...(existing ?? {
      id,
      lemma: first.lemma,
      language: { hebrew: 'Hebrew', aramaic: 'Aramaic', greek: 'Greek' }[first.language],
      transliteration: first.transliteration ?? '',
      pronunciation: '',
      definition: first.gloss ?? first.definition,
      derivation: '',
      renderings: '',
      dictionarySource: 'stepbible' as const,
    }),
    stepBible,
  }
}
const occurrences = new Map<string, string[]>()
const phrases = new Map<string, Set<string>>()
for (const [reference, verse] of Object.entries(data.verses)) {
  const ids = new Set<string>()
  for (const word of verse.words) {
    for (const id of word.ids) {
      ids.add(id)
      if (!phrases.has(id)) phrases.set(id, new Set())
      if (word.text) phrases.get(id)!.add(word.text)
    }
  }
  for (const id of ids) {
    if (!occurrences.has(id)) occurrences.set(id, [])
    occurrences.get(id)!.push(reference)
  }
}
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const entries: StrongSummary[] = Object.values(data.entries)
  .map((entry) => ({
    ...entry,
    verseCount: occurrences.get(entry.id)?.length ?? 0,
    originIds: entry.derivation
      .match(/\b[HG]\d+\b/g)
      ?.filter((id) => id !== entry.id && data.entries[id]),
  }))
  .sort((a, b) =>
    a.id[0] === b.id[0] ? Number(a.id.slice(1)) - Number(b.id.slice(1)) : a.id[0] === 'H' ? -1 : 1
  )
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
        ...(phrases.get(e.id) ?? []),
      ].join(' ')
    ),
  ])
)

export function strongEntries() {
  return byId.values()
}

export function strongEntry(input: string) {
  const id = normalizeStrongId(input)
  return id ? (byId.get(id) ?? null) : null
}

// Prefer the closest other tagged verse in this chapter. Use only verified
// KJV offsets, and exclude the entire passage the reader is studying.
export function compareWord(entry: StrongSummary, passage: unknown): StrongSummary {
  const context = readReference(passage)
  if (!context) return entry
  const { selectedBook, chapter, verse, endVerse, verses } = context
  for (let distance = 1; distance < verses.length; distance++) {
    for (const number of [endVerse + distance, verse - distance]) {
      const spans = data.verses[`${selectedBook.id}:${chapter}:${number}`]?.spans?.filter((span) =>
        span.ids.includes(entry.id)
      )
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

export function strongChapter(book: string, chapter: number) {
  const base = readChapter(book, String(chapter))
  if (!base) return {}
  return Object.fromEntries(
    base.verses.map((_, i) => [i + 1, data.verses[`${book}:${chapter}:${i + 1}`]])
  )
}

export function browseStrongs(input: {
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
  const selectedRefs = selected ? (occurrences.get(selected.id) ?? []) : []
  const books = bibleBooks
    .map((b) => ({
      id: b.id,
      name: b.name,
      count: selectedRefs.filter((r) => r.startsWith(`${b.id}:`)).length,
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
  const refs = selectedRefs.filter((ref) => !book || ref.startsWith(`${book}:`))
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
      ? refs.slice(start, start + 25).map((ref) => {
          const [bookId, c, v] = ref.split(':')
          const chapter = readChapter(bookId, c)!
          const verse = data.verses[ref]
          return {
            reference: `${chapter.selectedBook.name} ${c}:${v}`,
            href: `/bible?book=${bookId}&chapter=${c}&translation=kjv&verse=${v}#verse-${v}`,
            text: chapter.verses[Number(v) - 1],
            phrases: [
              ...new Set(
                verse.words
                  .filter((w) => w.ids.includes(selected.id))
                  .map((w) => w.text || '(not separately translated)')
              ),
            ],
            sourceDiffers: verse.spans === null,
          }
        })
      : [],
  }
}

export const strongsMetrics = {
  entries: entries.length,
  hebrew: entries.filter((entry) => entry.id.startsWith('H')).length,
  greek: entries.filter((entry) => entry.id.startsWith('G')).length,
  used: occurrences.size,
  verses: Object.keys(data.verses).length,
  aligned: Object.values(data.verses).filter((verse) => verse.spans !== null).length,
  occurrences: [...occurrences.values()].reduce((total, refs) => total + refs.length, 0),
}
