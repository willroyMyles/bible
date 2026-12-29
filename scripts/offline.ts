import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { build, type Manifest, type Plugin } from 'vite'
import { appleTouchIcon } from '../app/services/apple_touch_icon.js'
import { indexWords } from '../shared/concordance.js'
import { translations } from '../shared/reader_study.js'
import {
  offlinePrefix,
  atlasPath,
  libraryPath,
  type OfflineConfig,
  type OfflineEdition,
  type OfflineCatalog,
} from '../shared/offline.js'

const hash = (bytes: string | Buffer) =>
  createHash('sha256').update(bytes).digest('hex').slice(0, 20)
const source = (file: string) => readFileSync(join('resources/bible', file))
const edition = (file: string): OfflineEdition => JSON.parse(gunzipSync(source(file)).toString())

// Prepare the public text once per build. No user pages, session state or remote resources.
async function writeEditions(dir: string) {
  const { familyCatalog } = await import('../app/services/family_catalog.js')
  const save = (key: string, value: unknown) => {
    const bytes = Buffer.isBuffer(value) ? value : gzipSync(JSON.stringify(value))
    const name = `offline-${key}-${hash(bytes)}.bin`
    writeFileSync(join(dir, name), bytes)
    return '/assets/' + name
  }
  const kjv: { id: string; name: string; testament: string; chapters: string[][] }[] = JSON.parse(
    source('kjv.json').toString()
  )
  const paragraphs = JSON.parse(source('scribbles/paragraphs.json').toString())
  const bsb = edition('scribbles/bsb.json.gz')
  const catalog: OfflineCatalog = {
    books: kjv.map(({ chapters, ...book }) => ({ ...book, chapterCount: chapters.length })),
    translations: [],
    ranges: {},
  }
  const editions = {} as OfflineConfig['editions']
  for (const version of translations) {
    const { code } = version
    const data: OfflineEdition =
      code === 'kjv'
        ? {
            copyright: 'King James Version · Text from Arul John’s Bible KJV dataset (MIT).',
            books: kjv.map(({ id, chapters }) => ({
              id,
              chapters: chapters.map((chapter, i) => ({
                verses: chapter.map((text, v) => ({ number: v + 1, text })),
                paragraphs: paragraphs[id]?.[i + 1] ?? [1],
              })),
            })),
          }
        : edition(`${'sourceCode' in version ? 'thiagobodruk' : 'scribbles'}/${code}.json.gz`)
    const counts: Record<string, number[]> = {}
    const exceptions: Record<string, number[]> = {}
    let total = 0
    for (const book of catalog.books) {
      const chapters = data.books.find((b) => b.id === book.id)?.chapters
      if (chapters?.length !== book.chapterCount) throw new Error(`Incomplete ${code} ${book.id}`)
      const headings = bsb.books.find((b) => b.id === book.id)!.chapters
      counts[book.id] = chapters.map(({ verses }, i) => {
        const numbers = verses.map((v) => v.number)
        if (numbers.some((n, j) => n !== j + 1)) exceptions[`${book.id}:${i + 1}`] = numbers
        for (const v of headings[i].verses) {
          if (!v.heading) continue
          const target = verses.find((item) => item.number === v.number)
          if (target && !target.heading) target.heading = v.heading
        }
        total += verses.length
        return verses.length
      })
    }
    catalog.translations.push({
      ...version,
      counts,
      exceptions,
      metrics: [{ label: 'Verses', value: total }],
    })
    editions[code] = save(code, data)
  }
  const { data, lexicon } = await import('../app/services/strong_data.js')
  // Each gzip member contains one chapter. Slice the cached blob before decompressing.
  const berean = source('berean/chapters.gz')
  const { ranges, sha256 } = JSON.parse(source('berean/source.json').toString())
  if (createHash('sha256').update(berean).digest('hex') !== sha256)
    throw new Error('Invalid Berean snapshot')
  const positions = JSON.parse(gunzipSync(source('berean/positions.json.gz')).toString())
  const blocks: Buffer[] = []
  let offset = 0
  for (const book of kjv)
    book.chapters.forEach((chapter, index) => {
      const key = book.id + ':' + (index + 1)
      const tags = Object.fromEntries(
        chapter.map((_, i) => [i + 1, data.verses[key + ':' + (i + 1)]])
      )
      const words = JSON.parse(gunzipSync(berean.subarray(...ranges[key])).toString())
      if (words.some((row: unknown[], i: number) => row.length !== positions[key]?.[i]?.length))
        throw new Error('Missing positions for ' + key)
      const block = gzipSync(JSON.stringify({ tags, words, positions: positions[key] }))
      blocks.push(block)
      catalog.ranges[key] = [offset, (offset += block.length)]
    })
  return {
    editions,
    words: save('words', Buffer.concat(blocks)),
    concordance: save('concordance', indexWords(lexicon, data.verses)),
    plans: save('plans', source('study-plans.json.gz')),
    catalog: save('catalog', catalog),
    connections: save('cross-references', source('cross-references.json.gz')),
    commentary: save('commentary', source('analysis/commentary.json.gz')),
    family: save('family', familyCatalog(readFileSync('doc:bible/family-tree.json', 'utf8'))),
  }
}

// Building place profiles loads the entire concordance. Do that here, while
// the build already has the study data in memory, instead of on a download.
async function writeAtlas(dir: string) {
  const { atlasData } = await import('../app/services/study_atlas.js')
  const { mapProfile } = await import('../app/services/atlas_study.js')
  const ids = [
    ...atlasData.locations.map((s) => s.id),
    ...atlasData.atlasEntities
      .filter((e) => e.kind === 'place' && e.location?.coordinates)
      .map((e) => 'study-' + e.id),
  ]
  const profiles = Object.fromEntries(ids.map((id) => [id, mapProfile(id)]))
  writeFileSync(
    join(dir, 'offline-atlas.bin'),
    gzipSync(JSON.stringify({ ...atlasData, profiles }))
  )
}

// A restarted worker must be able to handle the first navigation before any
// app chunks are available. Keep its entire dependency graph in the registration.
async function bundleWorker() {
  const result = await build({
    configFile: false,
    publicDir: false,
    build: {
      write: false,
      lib: { entry: 'inertia/offline/worker.ts', formats: ['iife'], name: 'BibleWorker' },
    },
  })
  const output = Array.isArray(result) ? result[0] : result
  if (!('output' in output) || output.output.length !== 1 || output.output[0].type !== 'chunk') {
    throw new Error('Expected one self-contained offline worker')
  }
  return output.output[0].code
}

export function offlineBuild(version: string): Plugin {
  return {
    name: 'offline-bible',
    apply: 'build',
    async writeBundle({ dir }) {
      if (!dir) throw new Error('Missing Vite output directory')
      const manifest: Manifest = JSON.parse(readFileSync(join(dir, '.vite/manifest.json'), 'utf8'))
      const entry = manifest['inertia/app.tsx']
      const worker = await bundleWorker()
      const files = new Set<string>()
      // Include lazy pages and dynamic dependencies such as Leaflet, even on a cold start.
      for (const chunk of Object.values(manifest)) {
        for (const file of [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])])
          files.add('/assets/' + file)
      }
      const data = await writeEditions(dir)
      const { bundledLibrary } = await import('../app/services/inventory.js')
      await writeAtlas(dir)
      writeFileSync(join(dir, 'inventory.json'), JSON.stringify(await bundledLibrary()))
      writeFileSync(
        join(dir, 'reader-index.json'),
        JSON.stringify({ words: data.words, catalog: data.catalog })
      )
      const { editions, ...packs } = data
      for (const path of [...Object.values(packs), ...Object.values(editions)]) files.add(path)
      const staticFiles = [
        '/palettes.css',
        '/timeline-valley.jpg',
        '/manifest.webmanifest',
        '/apple-touch-icon.png',
      ]
      for (const folder of ['atlas-3d', 'fonts', 'licenses', 'icons']) {
        for (const item of readdirSync(join('public', folder), {
          recursive: true,
          withFileTypes: true,
        })) {
          if (item.isFile() && !item.name.startsWith('.'))
            staticFiles.push('/' + join(item.parentPath, item.name).slice('public/'.length))
        }
      }
      for (const path of staticFiles) files.add(path)
      const hashes = Object.fromEntries(
        [...files].map((path) => [
          path,
          hash(
            readFileSync(
              path.startsWith('/assets/') ? join(dir, path.slice(8)) : join('public', path)
            )
          ),
        ])
      )
      const config = {
        version,
        appleTouchIcon,
        script: '/assets/' + entry.file,
        styles: (entry.css ?? []).map((css) => '/assets/' + css),
        files: [...files, atlasPath, libraryPath],
        hashes,
        ...data,
      }
      const cache = offlinePrefix + hash(worker + JSON.stringify(config))
      writeFileSync(
        join(dir, 'offline-worker.js'),
        `self.offlineConfig = ${JSON.stringify({ cache, ...config })};\n${worker}`
      )
    },
  }
}
