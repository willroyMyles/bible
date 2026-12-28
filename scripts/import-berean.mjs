// Run with --download to populate the resumable cache, then rebuild offline.
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { bookCatalog } from '../shared/bible_catalog.ts'

const cache = new URL('../tmp/berean-source/', import.meta.url)
const output = new URL('../resources/bible/berean/', import.meta.url)
const origin = 'https://bible.helloao.org/api/d/bsb-interlinear/'
await mkdir(cache, { recursive: true })
await mkdir(output, { recursive: true })

async function get(path) {
  const file = new URL(path.replace('/', '-'), cache)
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT' || !process.argv.includes('--download')) throw error
  }
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(path + ': HTTP ' + response.status)
  const data = await response.json()
  const temp = new URL(file.href + '.tmp')
  await writeFile(temp, JSON.stringify(data))
  await rename(temp, file)
  return data
}

const { dataset, books } = await get('books.json')
if (dataset.id !== 'bsb-interlinear' || books.length !== bookCatalog.length)
  throw new Error('Invalid Berean catalog')
const bible = JSON.parse(await readFile(new URL('../resources/bible/kjv.json', import.meta.url)))
const chapters = books.flatMap((book, i) => {
  const local = bookCatalog[i]
  if (book.order !== i + 1 || book.numberOfChapters !== local.chapters || local.id !== bible[i].id)
    throw new Error('Book order or chapter count changed at ' + book.id)
  return bible[i].chapters.map((verses, j) => ({
    key: local.id + ':' + (j + 1),
    id: book.id,
    number: j + 1,
    count: verses.length,
  }))
})
let cursor = 0
let words = 0
let verses = 0
const blocks = []
const positions = {}
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (cursor < chapters.length) {
      const i = cursor++
      const { key, id, number, count } = chapters[i]
      const data = await get(id + '/' + number + '.json')
      if (
        data.dataset.sha256 !== dataset.sha256 ||
        data.book.id !== id ||
        data.chapter.number !== number ||
        data.chapter.content.length !== count
      )
        throw new Error('Inconsistent chapter ' + key)
      // Keep the source order alongside English-aligned tags for the offline interlinear.
      positions[key] = data.chapter.content.map((verse) =>
        verse.words.toSorted((a, b) => a.bsbPos - b.bsbPos).map((word) => word.pos)
      )
      const rows = data.chapter.content.map((verse, index) => {
        if (
          verse.verse !== index + 1 ||
          new Set(verse.words.map((w) => w.bsbPos)).size !== verse.words.length
        )
          throw new Error('Unexpected numbering at ' + key)
        verses++
        return verse.words
          .toSorted((a, b) => a.bsbPos - b.bsbPos)
          .map((w) => {
            if (typeof w.text !== 'string' || (w.strongs !== null && !/^[GH]\d+$/.test(w.strongs)))
              throw new Error('Unexpected word at ' + key)
            words++
            return {
              id: w.strongs?.replace(/^([GH])0+/, '$1') ?? null,
              language: w.language,
              text: w.text,
              transliteration: w.transliteration,
              gloss: w.gloss,
              parsing: w.parsingFull || w.parsing,
            }
          })
      })
      // Separate gzip members allow reading a single chapter without inflating the whole Bible.
      blocks[i] = gzipSync(JSON.stringify(rows), { level: 9 })
    }
  })
)
if (words !== dataset.totalNumberOfWords || verses !== dataset.totalNumberOfVerses)
  throw new Error('Incomplete word or verse count')
const bytes = Buffer.concat(blocks)
let offset = 0
const ranges = Object.fromEntries(
  chapters.map(({ key }, i) => [key, [offset, (offset += blocks[i].length)]])
)
const manifest = {
  source: origin + 'books.json',
  revision: dataset.sha256,
  words,
  verses,
  sha256: createHash('sha256').update(bytes).digest('hex'),
  ranges,
}
await writeFile(
  new URL('positions.json.gz', output),
  gzipSync(JSON.stringify(Object.fromEntries(chapters.map(({ key }) => [key, positions[key]]))))
)
await writeFile(new URL('chapters.gz', output), bytes)
await writeFile(new URL('source.json', output), JSON.stringify(manifest) + '\n')
console.log({ words, verses, bytes: bytes.length })
