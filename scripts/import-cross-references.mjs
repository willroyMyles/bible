import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'

// Usage: node scripts/import-cross-references.mjs [downloaded cross_references.txt]
const commit = '59b18c5af5845728c275d5b7178ad0d024172b1f'
const url = `https://raw.githubusercontent.com/scrollmapper/bible_databases/${commit}/sources/extras/cross_references.txt`
const input = process.argv[2]
const source = input ? await readFile(input, 'utf8') : await (await fetch(url)).text()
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
let duplicates = 0
const seen = new Set()
for (const row of source.trim().split(/\r?\n/).slice(1)) {
  const [from, to, score] = row.split('\t')
  const [start, end = start] = to.split('-')
  const a = ids.get(from),
    b = ids.get(start),
    c = ids.get(end)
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
for (const rows of Object.values(grouped))
  rows.sort((a, b) => b[2] - a[2] || a[0] - b[0] || a[1] - b[1])
await writeFile('resources/bible/cross-references.json.gz', gzipSync(JSON.stringify(grouped)))
const metadata = {
  repository: 'https://github.com/scrollmapper/bible_databases',
  commit,
  url,
  upstream: 'https://www.openbible.info/labs/cross-references/',
  license: 'https://creativecommons.org/licenses/by/4.0/',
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
