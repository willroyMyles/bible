// node scripts/import-holybooks.mjs /path/to/bobuk-holybooks
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { bookCatalog } from '../shared/bible_catalog.ts'

const source = process.argv[2]
if (!source) throw new Error('Supply a local bobuk/holybooks checkout')
const commit = '0dab245f361980d2af3f4075cba3fbe8c4fa31b2'
const codes = (
  'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL ' +
  'MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'
).split(' ')
const extra = { NEH: ['TOB','JDT'], SNG: ['WIS','SIR'], LAM: ['BAR'], MAL: ['1MA','2MA'] }
const order = codes.flatMap(code => [code, ...(extra[code] ?? [])])
const inputs = new Map()
const books = []
for (const code of order) {
  const canonical = bookCatalog[codes.indexOf(code)]
  const section = !canonical ? 'AP' : codes.indexOf(code) < 39 ? 'OT' : 'NT'
  const path = `EN/${section}/${code}/CPDV.json`
  const raw = await readFile(join(source, path))
  inputs.set(path, raw)
  const data = JSON.parse(raw.toString())
  const id = `${section}:${code}`
  if (data.version !== 'CPDV' || data.ID !== id + '(CPDV)' || !data.text.length)
    throw new Error('Invalid book ' + path)
  books.push({
    id: canonical?.id ?? data.name.toLowerCase().replaceAll(' ', '-'),
    name: canonical?.name ?? data.name,
    testament: section === 'NT' ? 'New Testament' : 'Old Testament',
    chapters: data.text.map((chapter, i) => {
      if (chapter.ID !== id + '.' + (i+1) || !chapter.text.length)
        throw new Error('Invalid chapter ' + chapter.ID)
      return chapter.text.map((verse, j) => {
        if (verse.ID !== String(j+1) || !verse.text.trim())
          throw new Error(`Invalid verse in ${chapter.ID} at ${j+1}`)
        return verse.text
      })
    }),
  })
}
const license = await readFile(join(source, 'LICENSE'))
inputs.set('LICENSE', license)
const digest = createHash('sha256')
for (const key of [...inputs.keys()].sort()) digest.update(inputs.get(key))
const sourceSha256 = digest.digest('hex')
if (sourceSha256 !== '894f1a398240234026a6022256f5326ef4ad7661c7fff5223a63b67607f3c731')
  throw new Error('Verify CPDV inputs against ' + commit)
const output = gzipSync(JSON.stringify(books), {level: 9})
const manifest = {
  repository: 'https://github.com/bobuk/holybooks',
  commit, translation: 'Catholic Public Domain Version', translator: 'Ronald L. Conte Jr.',
  rights: 'https://sacredbible.org/catholic/version.htm',
  sourceSha256, digestOrder: 'All EN/*/*/CPDV.json files and LICENSE, sorted by path, concatenated as bytes.',
  outputSha256: createHash('sha256').update(output).digest('hex'),
  normalization: 'Verified consecutive source IDs, retained verse strings and CPDV numbering, mapped book names and IDs for navigation. All seven EN/AP books appear in the Old Testament.',
  books: books.length,
  chapters: books.flatMap(b=>b.chapters).length,
  verses: books.flatMap(b=>b.chapters.flat()).length,
}
const dir = 'resources/bible/holybooks'
await mkdir(dir, {recursive: true})
await writeFile(join(dir,'cpdv.json.gz'), output)
await writeFile(join(dir,'source.json'), JSON.stringify(manifest,null,2)+'\n')
await writeFile('public/licenses/holybooks.txt', license)
console.log(manifest)
