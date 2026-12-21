import env from '#start/env'
import { chapterVerseCounts } from '#services/bible_reader'
import { esvReading } from '../../shared/esv.js'

export const esvEnabled = () => !!env.get('ESV_API_KEY')?.release().trim()
export const esvVerseCounts: Record<string, number[]> = { ...chapterVerseCounts, '3-john': [15] }

// Crossway's rolling quotas, per server process. Only request timestamps are retained.
const requests: number[] = []
function reserveRequest(now: number) {
  if (
    (requests.at(-60) ?? 0) > now - 60_000 ||
    (requests.at(-1000) ?? 0) > now - 3_600_000 ||
    (requests.at(-5000) ?? 0) > now - 86_400_000
  )
    return false
  requests.push(now)
  if (requests.length > 5000) requests.shift()
  return true
}

// Keep the response transient. It must never enter the bundled translation
// cache, Inertia history, notebook exports or the offline inventory.
export async function fetchEsv(book: string, chapter: number, verse?: number) {
  const token = env.get('ESV_API_KEY')?.release().trim()
  if (!token || !reserveRequest(Date.now())) return null
  const reading = esvReading(book, chapter, verse)
  const params = new URLSearchParams({
    'q': reading.reference,
    'include-passage-references': 'false',
    'include-headings': 'false',
    'include-footnotes': 'false',
    'include-verse-numbers': 'true',
    'include-first-verse-numbers': 'true',
    'include-short-copyright': 'true',
  })
  try {
    const response = await fetch(`https://api.esv.org/v3/passage/text/?${params}`, {
      headers: { Authorization: `Token ${token}` },
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
      cache: 'no-store',
    })
    if (!response.ok) return null
    const { passages } = (await response.json()) as { passages?: unknown }
    if (!Array.isArray(passages) || passages.length !== 1 || typeof passages[0] !== 'string')
      return null
    const text = passages[0].trim()
    if (!text.endsWith('(ESV)')) return null
    const parts = text.slice(0, -5).split(/\[(\d{1,3})\]/g)
    const introduction = parts[0].trim()
    const verseDetails: { number: number; text: string }[] = []
    for (let i = 1; i < parts.length; i += 2) {
      const number = Number(parts[i])
      const content = parts[i + 1].trim()
      if (
        !content ||
        number <= (verseDetails.at(-1)?.number ?? 0) ||
        number < (reading.start ?? 1) ||
        number > (reading.end ?? 500)
      )
        return null
      verseDetails.push({ number, text: content })
    }
    return verseDetails.length ? { introduction, verseDetails } : null
  } catch {
    return null
  }
}
