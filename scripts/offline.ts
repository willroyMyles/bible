import { familyCatalog } from '../app/services/family_catalog.js'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Manifest, Plugin } from 'vite'
import { translations } from '../shared/reader_study.js'
import {
  offlinePrefix,
  type OfflineConfig,
  type OfflineEdition,
  type OfflineCatalog,
} from '../shared/offline.js'

const hash = (bytes: string | Buffer) =>
  createHash('sha256').update(bytes).digest('hex').slice(0, 20)
const source = (file: string) => readFileSync(join('resources/bible', file))
const edition = (file: string): OfflineEdition => JSON.parse(gunzipSync(source(file)).toString())

// Prepare the public text once per build. No user pages, session state or remote resources.
function writeEditions(dir: string) {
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
  return {
    editions,
    catalog: save('catalog', catalog),
    connections: save('cross-references', source('cross-references.json.gz')),
    commentary: save('commentary', source('analysis/commentary.json.gz')),
    family: save('family', familyCatalog(readFileSync('doc:bible/family-tree.json', 'utf8'))),
  }
}

export function offlineBuild(): Plugin {
  return {
    name: 'offline-bible',
    apply: 'build',
    writeBundle({ dir }) {
      if (!dir) throw new Error('Missing Vite output directory')
      const manifest: Manifest = JSON.parse(readFileSync(join(dir, '.vite/manifest.json'), 'utf8'))
      const entry = manifest['inertia/app.tsx']
      const worker = manifest['inertia/offline/worker.ts']
      const files = new Set<string>()
      function include(key: string) {
        const chunk = manifest[key]
        const path = '/assets/' + chunk.file
        if (files.has(path)) return
        files.add(path)
        for (const css of chunk.css ?? []) files.add('/assets/' + css)
        for (const dependency of chunk.imports ?? []) include(dependency)
      }
      include('inertia/app.tsx')
      for (const page of [
        'bible',
        'study_notes',
        'dashboard',
        'downloads',
        'offline',
        'reference',
        'cross_references',
        'reference_graph',
        'family_tree',
      ]) {
        include(`inertia/pages/${page}.tsx`)
      }
      const data = writeEditions(dir)
      const config = {
        script: '/assets/' + entry.file,
        styles: (entry.css ?? []).map((css) => '/assets/' + css),
        files: [
          ...files,
          '/fonts/atkinson-regular.ttf',
          '/fonts/opendyslexic-regular.otf',
          '/licenses/kjv.txt',
          '/licenses/scripture-scribbles.txt',
          '/licenses/thiagobodruk-bible.txt',
          '/licenses/atkinson-hyperlegible.txt',
          '/licenses/opendyslexic.txt',
          '/licenses/trekhleb-bible-cross-references.txt',
          '/licenses/passage-analysis.txt',
          data.connections,
          data.commentary,
          data.family,
          data.catalog,
          ...Object.values(data.editions),
        ],
        ...data,
      }
      const cache = offlinePrefix + hash(worker.file + JSON.stringify(config))
      writeFileSync(
        join(dir, 'offline-worker.js'),
        `import "/assets/${worker.file}";\nself.offlineConfig = ${JSON.stringify({ cache, ...config })};\n`
      )
    },
  }
}
