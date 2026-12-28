import { explicitNameMeaning, nameLine } from './hebrew_names.js'
import type { StrongEntry, VerseWord } from './strongs.js'
import { chapterWordMatches, type WordMatch } from './chapter_search.js'
import type { ReaderAtlasEntry } from './study_atlas.js'

export type EntityMatch = WordMatch & { entries: ReaderAtlasEntry[] }

/** Prefer whole phrases, and retain ambiguous identities instead of guessing one. */
export function readerEntityMatches(text: string, entries: ReaderAtlasEntry[], verse: number) {
  const candidates = new Map<string, EntityMatch>()
  for (const entry of entries) {
    for (const term of entry.terms) {
      for (const match of chapterWordMatches(text, term)) {
        // The source also lists common nouns like “father” as aliases for God.
        if (entry.name === 'God' && !/^\p{Lu}/u.test(text.slice(match.start, match.end))) continue
        const key = `${match.start}:${match.end}`
        const candidate = candidates.get(key) ?? { ...match, entries: [] }
        if (!candidate.entries.some((item) => item.id === entry.id)) candidate.entries.push(entry)
        candidates.set(key, candidate)
      }
    }
  }
  const matches: EntityMatch[] = []
  for (const candidate of [...candidates.values()].sort(
    (a, b) => a.start - b.start || b.end - a.end
  )) {
    if (candidate.start < (matches.at(-1)?.end ?? 0)) continue
    const specific = candidate.entries.filter((entry) => entry.verses.includes(verse))
    const phrase = text.slice(candidate.start, candidate.end).toLowerCase()
    const relevant = specific.length ? specific : candidate.entries
    const exact = (entry: ReaderAtlasEntry) => entry.name.toLowerCase() === phrase
    relevant.sort((a, b) => Number(exact(b)) - Number(exact(a)))
    matches.push({ ...candidate, entries: relevant })
  }
  return matches
}

// A matching English gloss is a comparison, never a position in another translation.
// Do not choose between different words translated the same way in this verse.
export function bereanEntityMatch(phrase: string, words: VerseWord[]) {
  const matches = words.filter((word) => {
    const gloss = word.gloss?.replace(/\[[^\]]*\]/g, ' ')
    return gloss && chapterWordMatches(gloss, phrase).length
  })
  const ids = new Set(matches.map((word) => word.id))
  return ids.size === 1 ? matches[0].id : null
}

export function entityMeaning(entry: StrongEntry, phrase: string) {
  const senses = entry.stepBible?.senses ?? []
  const meanings = new Set(
    senses
      .filter((sense) => {
        // A secondary gloss may refer to someone other than the named subject.
        const subject = nameLine(sense)?.[1] ?? sense.gloss
        return (
          sense.language === 'hebrew' &&
          subject
            ?.toLowerCase()
            .split(/ or |, /)
            .includes(phrase.toLowerCase())
        )
      })
      .map(explicitNameMeaning)
      .filter(Boolean)
  )
  if (meanings.size === 1) return { label: 'Name meaning', text: [...meanings][0] }
  const gloss = senses.length === 1 && senses[0].gloss
  // A figurative definition alone can obscure the primary sense (e.g. G2316).
  const text =
    gloss && (!entry.definition || /^figuratively,/i.test(entry.definition))
      ? gloss
      : entry.definition
  return { label: 'Meaning', text }
}
