import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
export { bereanSpans } from '../../shared/berean_spans.js'
import type { VerseWord } from '../../shared/strongs.js'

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
