export type WordMatch = { start: number; end: number }

/** Literal, case-insensitive whole-word (or phrase) matches in Scripture text. */
export function chapterWordMatches(text: string, query: string): WordMatch[] {
  const term = query.trim()
  if (!term) return []
  const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])${literal}(?![\\p{L}\\p{N}_])`, 'giu')
  return Array.from(text.matchAll(pattern), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }))
}
