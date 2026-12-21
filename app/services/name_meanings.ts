import { biblicalNameMeanings } from '../data/biblical_name_meanings.js'

export type NameMeaning = { text: string; sources: string[] }

// Match punctuation variants such as Abed-nego, without fuzzy name matching.
export function nameKey(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[-‐‑’']/g, '')
}

const index = new Map<string, (typeof biblicalNameMeanings)[number][]>()
for (const entry of biblicalNameMeanings) {
  const key = nameKey(entry.name)
  index.set(key, [...(index.get(key) ?? []), entry])
}

export function findNameMeaning(
  name: string,
  record: Record<string, unknown> = {}
): NameMeaning | null {
  // A personal name's etymology must not be assigned to an unrelated place or object.
  if (
    typeof record.category === 'string' &&
    !['person', 'god', 'pagan-god', 'satan'].includes(record.category.toLowerCase())
  ) {
    return null
  }
  const entries = index.get(nameKey(name)) ?? []
  const gender = typeof record.gender === 'string' ? record.gender.toLowerCase() : null
  const matches = entries.filter((entry) => !entry.gender || !gender || entry.gender === gender)
  if (!matches.length) return null
  if (matches.length === 1) {
    return { text: matches[0].text, sources: [...matches[0].sources] }
  }
  // Ezer, Heber and ungendered Noah represent distinct Hebrew names.
  return {
    text: `This spelling represents different Hebrew names: ${matches
      .map((entry) => `${entry.gender ? `${entry.gender}: ` : ''}${entry.text}`)
      .join(' / ')}`,
    sources: [...new Set(matches.flatMap((entry) => entry.sources))],
  }
}
