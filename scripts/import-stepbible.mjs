// Import an independently attributed lexicon snapshot without changing KJV tags.
// node scripts/import-stepbible.mjs --download
// Cached responses allow interrupted imports to resume and offline rebuilds.
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const cache = path.join(root, 'tmp/stepbible-source')
const output = path.join(root, 'resources/bible/stepbible')
const origin = 'https://bible.helloao.org'
const download = process.argv.includes('--download')
const hash = (value) => createHash('sha256').update(value).digest('hex')
const languages = new Set(['hebrew', 'aramaic', 'greek'])
await mkdir(cache, { recursive: true })
await mkdir(output, { recursive: true })

async function response(apiPath, file) {
  const target = path.join(cache, file)
  try {
    return await readFile(target)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    if (!download) throw new Error(`Missing ${file}; run with --download`)
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(origin + apiPath, { signal: AbortSignal.timeout(20000) })
      if (!res.ok) throw new Error(`${apiPath}: HTTP ${res.status}`)
      const bytes = Buffer.from(await res.arrayBuffer())
      JSON.parse(bytes.toString())
      await writeFile(target + '.tmp', bytes)
      await rename(target + '.tmp', target)
      return bytes
    } catch (error) {
      if (attempt === 3) throw error
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt))
    }
  }
}

const catalogPath = '/api/d/stepbible-lexicon/lexicon.json'
const catalogBytes = await response(catalogPath, 'lexicon.json')
const catalog = JSON.parse(catalogBytes)
if (
  catalog.dataset?.id !== 'stepbible-lexicon' ||
  !Array.isArray(catalog.lexicon) ||
  catalog.lexicon.length !== catalog.dataset.totalNumberOfLexicon ||
  !catalog.lexicon.length
)
  throw new Error('Invalid lexicon catalog')
const ids = catalog.lexicon.map((entry) => entry.id)
if (new Set(ids).size !== ids.length || ids.some((id) => !/^[HG]\d{4}$/.test(id))) {
  throw new Error('Invalid or duplicate catalog IDs')
}

const entries = {}
const sources = {}
let cursor = 0
let completed = 0
await Promise.all(
  Array.from({ length: 12 }, async () => {
    while (cursor < ids.length) {
      const id = ids[cursor++]
      const apiPath = `/api/d/stepbible-lexicon/lexicon/${id}.json`
      const bytes = await response(apiPath, `${id}.json`)
      const payload = JSON.parse(bytes)
      const entry = payload.entry
      if (
        payload.dataset?.id !== catalog.dataset.id ||
        payload.dataset.sha256 !== catalog.dataset.sha256 ||
        entry?.id !== id ||
        !languages.has(entry.language) ||
        !Array.isArray(entry.senses) ||
        !entry.senses.length ||
        new Set(entry.senses.map((sense) => sense.id)).size !== entry.senses.length
      )
        throw new Error(
          `Invalid or changed dataset for ${id}; use a fresh cache for a new snapshot`
        )
      for (const sense of entry.senses) {
        if (
          typeof sense.id !== 'string' ||
          !new RegExp(`^${id}[A-Za-z]*$`).test(sense.id) ||
          !languages.has(sense.language) ||
          typeof sense.lemma !== 'string' ||
          typeof sense.definition !== 'string' ||
          ['transliteration', 'partOfSpeech', 'gloss'].some(
            (key) => sense[key] !== null && typeof sense[key] !== 'string'
          )
        )
          throw new Error(`Invalid sense in ${id}`)
      }
      entries[id[0] + Number(id.slice(1))] = entry
      sources[id] = hash(bytes)
      completed++
      if (completed % 1000 === 0) console.log(`Validated ${completed}/${ids.length} entries`)
    }
  })
)

const sorted = Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)))
const bytes = gzipSync(JSON.stringify({ dataset: catalog.dataset, entries: sorted }))
const digest = hash(bytes)
const filename = `lexicon-${digest.slice(0, 16)}.json.gz`
await writeFile(path.join(output, filename + '.tmp'), bytes)
await rename(path.join(output, filename + '.tmp'), path.join(output, filename))
const manifest = {
  source: origin + catalogPath,
  importedAt: new Date().toISOString(),
  upstreamSha256: catalog.dataset.sha256,
  catalogSha256: hash(catalogBytes),
  output: filename,
  outputSha256: digest,
  entries: ids.length,
  senses: Object.values(entries).reduce((sum, entry) => sum + entry.senses.length, 0),
  dataset: catalog.dataset,
  transformations:
    'Grouped by unpadded base ID; original padded entry IDs and all sense fields retained. KJV data unchanged.',
  detailSha256: Object.fromEntries(Object.entries(sources).sort(([a], [b]) => a.localeCompare(b))),
}
// The manifest is the atomic pointer to an already-written immutable artifact.
await writeFile(path.join(output, 'source.json.tmp'), JSON.stringify(manifest, null, 2) + '\n')
await rename(path.join(output, 'source.json.tmp'), path.join(output, 'source.json'))
console.log(
  `Imported ${manifest.entries} entries / ${manifest.senses} senses (${bytes.length} compressed bytes)`
)
