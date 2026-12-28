import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import type { StrongEntry, StrongVerse, StepBibleEntry } from '../../shared/strongs.js'

// Shared by the server and the offline catalog build, which runs outside Adonis.
const resource = (path: string) => new URL(`../../resources/bible/${path}`, import.meta.url)
const manifest = JSON.parse(await readFile(resource('strongs/source.json'), 'utf8')) as {
  canonicalKjvSha256: string
}
const kjvHash = createHash('sha256')
  .update(await readFile(resource('kjv.json')))
  .digest('hex')
if (kjvHash !== manifest.canonicalKjvSha256)
  throw new Error(
    'KJV text changed. Rebuild the Strong’s concordance with scripts/import-strongs.py before serving word links.'
  )
export const data = JSON.parse(
  gunzipSync(await readFile(resource('strongs/concordance.json.gz'))).toString()
) as { entries: Record<string, StrongEntry>; verses: Record<string, StrongVerse> }
const stepManifest = JSON.parse(await readFile(resource('stepbible/source.json'), 'utf8')) as {
  output: string
  outputSha256: string
  entries: number
}
const stepBytes = await readFile(resource(`stepbible/${stepManifest.output}`))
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
export const lexicon = Object.values(data.entries).sort((a, b) =>
  a.id[0] === b.id[0] ? Number(a.id.slice(1)) - Number(b.id.slice(1)) : a.id[0] === 'H' ? -1 : 1
)
