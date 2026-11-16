// Usage: node scripts/import-thiagobodruk.mjs /path/to/thiagobodruk-bible
// The checkout must contain the pinned JSON files and LICENSE; nothing is fetched at runtime.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { thiagobodrukTranslations } from '../shared/thiagobodruk_translations.ts'

const commit = '4c8b8a4a7bd75fee381e1b55523b152191d6a1a5'
const sha256 = (data) => createHash('sha256').update(data).digest('hex')
const hashes = {
  rv: 'beedc3620f394af90960db401c6cefb0b1fc2a52e89d4829953a61257f7316a5',
  webu: 'b8b8202a7f513366aa4f62578c6c7bd37fb9063aac9fea66bd57a0c2727ce75d',
  wmb: '8b7e9f8a64682d99e292c5b9895fa7dbe672449c8dc7d0501bd779e52650258b',
  wmbbe: '7a7333102ff87b2cca90acf6ebb266b7e3d23807431c7c0c1ea2d3c14e78a402',
}
const editions = { rv: 'eng-rv', webu: 'engwebu', wmb: 'engwmb', wmbbe: 'engwmbb' }
// Upstream uses Portuguese abbreviations even for English editions. Never match by array order.
const abbreviations = (
  'gn ex lv nm dt js jz rt 1sm 2sm 1rs 2rs 1cr 2cr ed ne et jó sl pv ec ct is jr lm ez dn ' +
  'os jl am ob jn mq na hc sf ag zc ml mt mc lc jo atos rm 1co 2co gl ef fp cl 1ts 2ts ' +
  '1tm 2tm tt fm hb tg 1pe 2pe 1jo 2jo 3jo jd ap'
).split(' ')

// The source arrays collapse omitted verses. Restore their reference numbers without adding text.
// Checked against the corresponding numbered editions at https://ebible.org/<edition>/.
const commonOmissions = { 'luke:17': [36], 'acts:8': [37], 'acts:15': [34], 'acts:24': [7] }
const rvOmissions = {
  ...commonOmissions,
  'matthew:17': [21],
  'matthew:18': [11],
  'matthew:23': [14],
  'mark:7': [16],
  'mark:9': [44, 46],
  'mark:11': [26],
  'mark:15': [28],
  'john:5': [4],
  'acts:28': [29],
  'romans:16': [24],
}

export function normalizeTranslation(input, canonical, code) {
  if (!Object.hasOwn(hashes, code)) throw new Error(`Unknown translation: ${code}`)
  if (!Array.isArray(input) || input.length !== 66) throw new Error(`${code}: expected 66 books`)
  const byAbbreviation = new Map(input.map((book) => [book.abbrev, book]))
  if (byAbbreviation.size !== 66) throw new Error(`${code}: duplicate book`)
  return canonical.map((book, bookIndex) => {
    const source = byAbbreviation.get(abbreviations[bookIndex])
    if (
      !source ||
      !Array.isArray(source.chapters) ||
      source.chapters.length !== book.chapters.length
    )
      throw new Error(`${code}: missing or invalid chapters for ${book.id}`)
    return {
      id: book.id,
      chapters: source.chapters.map((chapter, chapterIndex) => {
        const key = `${book.id}:${chapterIndex + 1}`
        const omitted = (code === 'rv' ? rvOmissions : commonOmissions)[key] ?? []
        let lastVerse = book.chapters[chapterIndex].length
        // These editions place the doxology at Romans 14:24–26, not Romans 16:25–27.
        if (code !== 'rv' && key === 'romans:14') lastVerse = 26
        if (code !== 'rv' && key === 'romans:16') lastVerse = 24
        const numbers = Array.from({ length: lastVerse }, (_, index) => index + 1).filter(
          (number) => !omitted.includes(number)
        )
        if (!Array.isArray(chapter) || chapter.length !== numbers.length)
          throw new Error(`${code}: unexpected verse count at ${key}`)
        return {
          verses: chapter.map((text, index) => {
            if (typeof text !== 'string' || !text.trim())
              throw new Error(`${code}: empty or invalid verse at ${key}:${numbers[index]}`)
            return { number: numbers[index], text }
          }),
          paragraphs: [1],
        }
      }),
    }
  })
}

async function main() {
  const source = process.argv[2]
  if (!source) throw new Error('Supply a local thiagobodruk/bible checkout')
  const canonical = JSON.parse(await readFile('resources/bible/kjv.json', 'utf8'))
  const license = await readFile(path.join(source, 'LICENSE'))
  const outputs = []
  const manifest = {
    repository: 'https://github.com/thiagobodruk/bible',
    commit,
    transformations:
      'Mapped stable book abbreviations to canonical IDs; preserved verse strings exactly; restored omitted verse numbers; retained Romans doxology placement. Paragraphs start at verse 1; the reader adds separate BSB editorial headings.',
    limitations:
      'Upstream scraped text can contain inline footnote prose and unusual punctuation. These are retained, not heuristically rewritten. This import is not a proofread publisher edition.',
    omittedVerseNumbers: {
      rv: rvOmissions,
      webu: commonOmissions,
      wmb: commonOmissions,
      wmbbe: commonOmissions,
    },
    versions: [],
  }
  for (const translation of thiagobodrukTranslations) {
    const { code, name, sourceCode } = translation
    const raw = await readFile(path.join(source, `json/${sourceCode}.json`))
    if (sha256(raw) !== hashes[code])
      throw new Error(
        `${sourceCode}: source differs from pinned revision ${commit}; review before importing`
      )
    const books = normalizeTranslation(
      JSON.parse(raw.toString('utf8').replace(/^\uFEFF/, '')),
      canonical,
      code
    )
    const copyright = `${name} · Public-domain text via thiagobodruk/bible. Source formatting: MIT.`
    const output = gzipSync(JSON.stringify({ code, name, copyright, books }), { level: 9 })
    outputs.push({ code, output })
    manifest.versions.push({
      ...translation,
      copyright,
      licenseUrl: `https://ebible.org/${editions[code]}/copyright.htm`,
      numberingReference: `https://ebible.org/${editions[code]}/`,
      sourceSha256: sha256(raw),
      outputSha256: sha256(output),
      books: books.length,
      chapters: books.reduce((total, book) => total + book.chapters.length, 0),
      verses: books.reduce(
        (total, book) => total + book.chapters.reduce((n, chapter) => n + chapter.verses.length, 0),
        0
      ),
    })
  }
  // Validate every source before writing any bundled files.
  const target = 'resources/bible/thiagobodruk'
  await mkdir(target, { recursive: true })
  for (const { code, output } of outputs) await writeFile(`${target}/${code}.json.gz`, output)
  await writeFile(`${target}/source.json`, JSON.stringify(manifest, null, 2) + '\n')
  await writeFile(`${target}/LICENSE`, license)
  await writeFile('public/licenses/thiagobodruk-bible.txt', license)
  console.log(`Imported ${outputs.length} translations from ${commit}.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  await main()
