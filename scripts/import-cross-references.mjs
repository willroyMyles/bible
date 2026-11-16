import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'

// Usage: node scripts/import-cross-references.mjs [downloaded cross_references.txt]
// Pinned source and normalization follow trekhleb/bible-cross-references.
const commit = '23bf0908858c949e519abe7a4ce7f4492f5fb3ba'
const url = `https://raw.githubusercontent.com/trekhleb/bible-cross-references/${commit}/data/raw/openbible-cross-references.zip`
const archiveSha256 = '83e9db0a08054ed99848531512729f0190dbbac85416f408f2362b5dc36d421d'
const sourceSha256 = 'd18f0cdee1fd9a0bb289e0c30154485857b396124f68fe0dcc37aaa5982644f8'
const hash = (data) => createHash('sha256').update(data).digest('hex')
const input = process.argv[2]
let source
if (input) {
  source = await readFile(input, 'utf8')
} else {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Download failed: ${response.status}`)
  const archive = Buffer.from(await response.arrayBuffer())
  if (hash(archive) !== archiveSha256) throw new Error('Source archive checksum mismatch')
  const directory = await mkdtemp(join(tmpdir(), 'bible-cross-references-'))
  try {
    const path = join(directory, 'source.zip')
    await writeFile(path, archive)
    source = execFileSync('unzip', ['-p', path, 'cross_references.txt'], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
if (hash(source) !== sourceSha256)
  throw new Error('Source text checksum mismatch; review and update the pin before importing')
if (!source.startsWith('From Verse\tTo Verse\tVotes')) throw new Error('Unexpected source format')
const books = JSON.parse(await readFile('resources/bible/kjv.json', 'utf8'))
const codes =
  'Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev'.split(
    ' '
  )
const ids = new Map()
let ordinal = 0
books.forEach((book, b) =>
  book.chapters.forEach((verses, c) =>
    verses.forEach((_, v) => {
      ids.set(`${codes[b]}.${c + 1}.${v + 1}`, ordinal++)
    })
  )
)
const grouped = {}
const rejected = []
const remapped = []
const resolve = (reference, row) => {
  if (reference === '3John.1.15') {
    remapped.push({ row, from: reference, to: '3John.1.14' })
    return ids.get('3John.1.14')
  }
  return ids.get(reference)
}
let duplicates = 0
const seen = new Set()
for (const row of source.trim().split(/\r?\n/).slice(1)) {
  const [from, to, score] = row.split('\t')
  const [start, end = start] = to.split('-')
  const a = resolve(from, row),
    b = resolve(start, row),
    c = resolve(end, row)
  if (a === undefined || b === undefined || c === undefined || c < b || !/^-?\d+$/.test(score)) {
    rejected.push(row)
    continue
  }
  const key = `${a}:${b}:${c}`
  if (seen.has(key)) {
    duplicates++
    continue
  }
  seen.add(key)
  ;(grouped[a] ??= []).push([b, c, Number(score)])
}
if (rejected.length) throw new Error(`Invalid source rows: ${JSON.stringify(rejected)}`)
if (seen.size !== 344799) throw new Error(`Unexpected connection count: ${seen.size}`)
for (const rows of Object.values(grouped))
  rows.sort((a, b) => b[2] - a[2] || a[0] - b[0] || a[1] - b[1])
await writeFile('resources/bible/cross-references.json.gz', gzipSync(JSON.stringify(grouped)))
const metadata = {
  repository: 'https://github.com/trekhleb/bible-cross-references',
  commit,
  url,
  upstream: 'https://www.openbible.info/labs/cross-references/',
  license: 'https://creativecommons.org/licenses/by/4.0/',
  archiveSha256,
  remapped,
  sourceHeader: source.split('\n')[0],
  sha256: createHash('sha256').update(source).digest('hex'),
  connections: seen.size,
  sourceVerses: Object.keys(grouped).length,
  duplicates,
  rejected,
}
await writeFile(
  'resources/bible/cross-references-source.json',
  JSON.stringify(metadata, null, 2) + '\n'
)
console.log({
  connections: seen.size,
  sourceVerses: metadata.sourceVerses,
  duplicates,
  rejected: rejected.length,
})
