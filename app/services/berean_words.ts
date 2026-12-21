import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import type { TranslationVerse } from '#services/translation_data'
import type { VerseWord, WordSpan } from '../../shared/strongs.js'

const manifest = JSON.parse(
  await readFile(app.makePath('resources/bible/berean/source.json'), 'utf8')
) as {
  sha256: string
  ranges: Record<string, [number, number]>
}
const chapters = await readFile(app.makePath('resources/bible/berean/chapters.gz'))
if (createHash('sha256').update(chapters).digest('hex') !== manifest.sha256)
  throw new Error('Berean word study checksum mismatch. Rebuild with scripts/import-berean.mjs.')

export function bereanChapter(book: string, chapter: number): VerseWord[][] {
  const range = manifest.ranges[`${book}:${chapter}`]
  if (!range) return []
  return JSON.parse(gunzipSync(chapters.subarray(...range)).toString())
}

const tokens = (text: string) => [...text.matchAll(/[\p{L}\p{N}]+/gu)]

// Only attach offsets if every English token agrees in order. Psalm titles may
// be part of the interlinear but a separate heading in the reader.
export function bereanSpans(verse: TranslationVerse, words: VerseWord[]): WordSpan[] | null {
  const english = tokens(verse.text)
  const glosses = words.flatMap((word, position) =>
    tokens(word.gloss ?? '').map(([text]) => ({ text: text.toLowerCase(), position }))
  )
  const extra = glosses.length - english.length
  if (extra < 0) return null
  if (extra > 0) {
    const heading = tokens(verse.heading ?? '')
    if (
      heading.length !== extra ||
      heading.some(([text], i) => text.toLowerCase() !== glosses[i].text) ||
      glosses[extra - 1].position === glosses[extra]?.position
    )
      return null
  }
  const spans: WordSpan[] = []
  for (const [i, token] of english.entries()) {
    const { text, position } = glosses[i + extra]
    if (token[0].toLowerCase() !== text) return null
    const id = words[position].id
    if (!id) continue
    const start = token.index
    const end = start + token[0].length
    const previous = spans.at(-1)
    if (previous?.position === position) previous.end = end
    else spans.push({ start, end, ids: [id], position })
  }
  return spans
}
