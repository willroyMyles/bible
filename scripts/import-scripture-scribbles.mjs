// Usage: node scripts/import-scripture-scribbles.mjs /path/to/scripture-scribbles
// Converts the pinned, MIT-licensed upstream data into chapter-only reader payloads.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'
import { gzipSync, gunzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import path from 'node:path'

const source = process.argv[2]
if (!source) throw new Error('Supply a local Scripture Scribbles checkout')
const target = 'resources/bible/scribbles'
await mkdir(target, { recursive: true })
const canonical = JSON.parse(await readFile('resources/bible/kjv.json', 'utf8'))
const paragraphs = JSON.parse(await readFile(path.join(source, 'data/paragraph-map.json'), 'utf8'))
const names = {
  web: 'World English Bible',
  asv: 'American Standard Version',
  bsb: 'Berean Standard Bible',
  webbe: 'World English Bible (British)',
  bbe: 'Bible in Basic English',
  lsv: 'Literal Standard Version',
  ylt: 'Young’s Literal Translation',
  darby: 'Darby Bible',
}
const clean = (text) =>
  String(text ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/\\[a-z0-9]+\*?/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
const manifest = {
  repository: 'https://github.com/DaveWyborn/scripture-scribbles',
  commit: execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  transformations:
    'Removed word alignments and USFM/HTML presentation markers; retained numbered verses, headings, footnotes and WEB paragraph boundaries. Existing KJV text is unchanged.',
  versions: [],
}
for (const [code, name] of Object.entries(names)) {
  const raw = await readFile(path.join(source, `data/${code}-bible-enhanced.json.gz`))
  const input = JSON.parse(gunzipSync(raw))
  if (input.books.length !== 66) throw new Error(`${code}: incomplete Bible`)
  const books = canonical.map((book) => {
    const match = input.books.find((b) => b.name === book.name)
    if (!match || match.chapters.length !== book.chapters.length)
      throw new Error(`${code}: missing ${book.name}`)
    return {
      id: book.id,
      chapters: match.chapters.map((chapter, index) => {
        if (chapter.number !== index + 1) throw new Error('Unexpected chapter order')
        const seen = new Set()
        const verses = chapter.verses
          .map((verse) => {
            if (!Number.isInteger(verse.number) || verse.number < 1 || seen.has(verse.number))
              throw new Error('Invalid verse numbering')
            seen.add(verse.number)
            const text = clean(verse.text)
            if (!text)
              throw new Error(`${code}: empty verse ${book.name} ${chapter.number}:${verse.number}`)
            return {
              number: verse.number,
              text,
              ...(verse.heading ? { heading: clean(verse.heading) } : {}),
              ...(verse.footnotes?.length
                ? { footnotes: verse.footnotes.map((note) => clean(note.text)) }
                : {}),
            }
          })
          .sort((a, b) => a.number - b.number)
        return { verses, paragraphs: paragraphs.books[book.name]?.[String(chapter.number)] ?? [1] }
      }),
    }
  })
  const output = gzipSync(JSON.stringify({ code, name, copyright: input.copyright, books }), {
    level: 9,
  })
  await writeFile(`${target}/${code}.json.gz`, output)
  manifest.versions.push({
    code,
    name,
    copyright: input.copyright,
    sourceSha256: createHash('sha256').update(raw).digest('hex'),
    outputSha256: createHash('sha256').update(output).digest('hex'),
  })
}
await writeFile(
  `${target}/paragraphs.json`,
  JSON.stringify(Object.fromEntries(canonical.map((b) => [b.id, paragraphs.books[b.name]])))
)
await writeFile(`${target}/source.json`, JSON.stringify(manifest, null, 2) + '\n')
await copyFile(path.join(source, 'LICENSE'), `${target}/LICENSE`)
await writeFile(
  'shared/bible_catalog.ts',
  `// Canonical identities from the existing KJV dataset.\nexport const bookCatalog = ${JSON.stringify(
    canonical.map(({ id, name, chapters }) => ({ id, name, chapters: chapters.length })),
    null,
    2
  )} as const\n`
)
console.log(`Imported ${manifest.versions.length} translations; retained existing KJV.`)
