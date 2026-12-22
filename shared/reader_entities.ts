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
