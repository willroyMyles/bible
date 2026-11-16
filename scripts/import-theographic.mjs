// Usage: node scripts/import-theographic.mjs /path/to/theographic-bible-metadata
// Imports the pinned JSON export; the application never fetches this data at runtime.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import path from 'node:path'

const commit = '8100f4704f1284e179e01011f3b062f7d7ec6788'
const repository = 'https://github.com/robertrouse/theographic-bible-metadata'
const source = process.argv[2]
if (!source) throw new Error('Supply a local Theographic checkout')
if (
  execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() !== commit
)
  throw new Error(`Expected source revision ${commit}; review a newer export before importing`)
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const inputs = {}
async function table(name) {
  const file = `json/${name}.json`
  const raw = await readFile(path.join(source, file))
  const pinned = execFileSync('git', ['-C', source, 'show', `${commit}:${file}`], {
    maxBuffer: 100 * 1024 * 1024,
  })
  if (sha256(raw) !== sha256(pinned)) throw new Error(`Modified source: ${file}`)
  const rows = JSON.parse(raw)
  if (!Array.isArray(rows) || new Set(rows.map((row) => row.id)).size !== rows.length)
    throw new Error(`Invalid or duplicate record IDs: ${file}`)
  inputs[file] = { sha256: sha256(raw), records: rows.length }
  return rows
}
const books = await table('books')
const verses = await table('verses')
const people = await table('people')
const places = await table('places')
const events = await table('events')
const dictionary = await table('easton')
const groups = await table('peopleGroups')
const canonical = JSON.parse(await readFile('resources/bible/kjv.json', 'utf8'))
const canonicalByName = new Map(canonical.map((book) => [book.name, book]))
const bookByOsis = new Map(
  books.map((row) => [row.fields.osisName, canonicalByName.get(row.fields.bookName)])
)
const verseById = new Map(
  verses.map((row) => {
    const [osis, ch, v] = row.fields.osisRef.split('.')
    const book = bookByOsis.get(osis)
    if (!book?.chapters[Number(ch) - 1]?.[Number(v) - 1])
      throw new Error(`Unmapped verse ${row.fields.osisRef}`)
    return [
      row.id,
      { book: book.name, chapter: Number(ch), verse: Number(v), order: Number(row.fields.verseID) },
    ]
  })
)
function references(ids = []) {
  const sorted = [...new Set(ids)]
    .map((id) => {
      const verse = verseById.get(id)
      if (!verse) throw new Error(`Unknown verse ID ${id}`)
      return verse
    })
    .sort((a, b) => a.order - b.order)
  const ranges = []
  for (const v of sorted) {
    const last = ranges.at(-1)
    if (last && last.book === v.book && last.chapter === v.chapter && last.end + 1 === v.verse)
      last.end = v.verse
    else ranges.push({ ...v, end: v.verse })
  }
  return ranges.map((v) => `${v.book} ${v.chapter}:${v.verse}${v.end > v.verse ? `-${v.end}` : ''}`)
}
// Individually reviewed source identities. Never join records by spelling or array position.
const curated = {
  reccdFYIq50NyxNej: 'abraham',
  rechda7WMDuW1jBTq: 'sarah',
  recqIoG1fkaNWJ1y0: 'isaac',
  recZb9e7YIG9qh2qX: 'rebekah',
  recsU2ZSdzBvDqzgI: 'jacob',
  rechuDYJoK32gmrME: 'joseph-patriarch',
  recz2xTRGz9XZD6dT: 'joseph-mary',
  recnheSkryxih4g9J: 'mary-jesus',
  recgkFqZovgbr3pAi: 'jesus',
  rec2g4pDxdGNNM4A3: 'elizabeth',
  recjNRR60PAuFtjha: 'moses',
  recv0dAY2ULzJ687g: 'aaron',
  recTMYikvzJ27cDlA: 'nebuchadnezzar',
  recU1v1l7ZuJsuK0g: 'augustus',
  rec81f3wE4gATsRRE: 'bethlehem-judah',
  recsyolL81TBx45nu: 'bethlehem-zebulun',
  recmRfnw4XzPBH9jc: 'nazareth',
  recL1WV82pXaRBQ59: 'jerusalem',
  recmL1lWBqWP3mAq3: 'galilee',
  rec5Yu6987dc60uKz: 'sinai',
}
const idFor = (id) => curated[id] ?? `theographic-${id}`
const rawEntities = new Map([...people, ...places].map((row) => [row.id, row]))
for (const id of Object.keys(curated))
  if (!rawEntities.has(id)) throw new Error(`Missing crosswalk identity ${id}`)
const dictionaryById = new Map(dictionary.map((row) => [row.id, row.fields.dictText]))
const groupById = new Map(groups.map((row) => [row.id, row.fields.groupName]))
const ledger = await readFile(path.join(source, 'data-quality/issues.yaml'), 'utf8')
const issuesById = new Map()
for (const block of ledger.split(/^- id: /m).slice(1)) {
  if (!/^  status: (open|needs-research)$/m.test(block)) continue
  const title = block.match(/^  title: (.+)$/m)?.[1]?.replace(/^"|"$/g, '')
  const records = block.match(/\n  records:([\s\S]*?)\n  field:/)?.[1] ?? ''
  for (const match of records.matchAll(/\bid: (rec\w+)/g)) {
    issuesById.set(match[1], [
      ...(issuesById.get(match[1]) ?? []),
      `${block.split('\n')[0]}: ${title}`,
    ])
  }
}
const plain = (text) =>
  String(text ?? '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .trim()
const sourceRecord = (row, tableName) => ({
  id: row.id,
  slug: row.fields.slug ?? String(row.fields.eventID),
  url: `${repository}/blob/${commit}/json/${tableName}.json`,
})
const entities = [
  ...people.map((row) => [row, 'person']),
  ...places.map((row) => [row, 'place']),
].map(([row, kind]) => {
  const f = row.fields
  const refs = references(f.verses)
  const texts = [
    ...new Set(
      (f.eastons ?? [])
        .map((id) => dictionaryById.get(id))
        .filter(Boolean)
        .map(plain)
    ),
  ]
  const title = f.displayTitle ?? f.name ?? f.kjvName
  const first = refs[0]
  const warnings = issuesById.get(row.id) ?? []
  const entry = {
    id: idFor(row.id),
    name: kind === 'person' ? f.name : title,
    qualifier: `${title}${first ? ` · ${first}` : ' · No linked KJV verses'}`,
    kind,
    // Dictionary articles can cover multiple namesakes. Never turn their opening
    // paragraph into a biography of every linked person/place.
    summary: `${title} — ${kind === 'place' ? (f.featureSubType ?? f.featureType ?? 'place') : 'person'} in the Theographic index. ${refs.length} linked KJV passage${refs.length === 1 ? '' : 's'}.${texts.length ? ' Includes a source-linked Easton’s dictionary article.' : ''}`,
    article: [],
    references: refs,
    aliases: [],
    sources: ['theographic', ...(texts.length ? ['easton'] : [])],
    sourceRecord: sourceRecord(row, kind === 'person' ? 'people' : 'places'),
    alternateNames: [
      ...new Set([
        ...(f.alsoCalled ? f.alsoCalled.split(',').map((name) => name.trim()) : []),
        ...[f.kjvName, f.esvName].filter((name) => name && name !== title),
      ]),
    ],
    dictionary: texts,
    groups: (f.memberOf ?? []).map((id) => groupById.get(id)).filter(Boolean),
    warnings,
  }
  if (kind === 'place') {
    const coords = [f.latitude, f.longitude].map((value) =>
      value === undefined || value === '' ? NaN : Number(value)
    )
    const disputed =
      /sinai|horeb/i.test(f.slug) ||
      warnings.some((warning) => /coordinate|mapped|location/i.test(warning))
    const located =
      !disputed &&
      f.precision !== 'Unlocated' &&
      coords.every(Number.isFinite) &&
      Math.abs(coords[0]) <= 90 &&
      Math.abs(coords[1]) <= 180
    entry.location = {
      modernName: 'See source location notes',
      confidence: disputed ? 'disputed' : located ? 'approximate' : 'unlocated',
      note: [
        f.comment,
        located
          ? 'Theographic source coordinates; an approximate locator, not a verified ancient site.'
          : 'No reliable point plotted for this source record.',
        f.precision ? `Source precision: ${f.precision}.` : '',
      ]
        .filter(Boolean)
        .join(' '),
      ...(located ? { coordinates: coords } : {}),
      source: `${repository}/blob/${commit}/json/places.json`,
    }
    entry.sources.push('openbible')
  }
  return entry
})
const relations = new Map()
function relate(from, to, label, family) {
  if (!rawEntities.has(to) || from === to) return
  const sourceRow = rawEntities.get(from)
  const targetRow = rawEntities.get(to)
  const common = (sourceRow.fields.verses ?? []).filter((v) =>
    (targetRow.fields.verses ?? []).includes(v)
  )
  const relation = {
    from: idFor(from),
    to: idFor(to),
    label,
    family,
    certainty: 'qualified',
    note: 'Relationship supplied by Theographic; linked passages mention these records and are not independent verification of the relationship.',
    references: references(common),
    sources: ['theographic'],
  }
  relations.set(`${relation.from}:${relation.to}:${label}`, relation)
}
for (const row of people) {
  for (const [field, label] of [
    ['father', 'Father of'],
    ['mother', 'Mother of'],
  ])
    for (const id of row.fields[field] ?? []) relate(id, row.id, label, true)
  for (const id of row.fields.partners ?? [])
    if (row.id < id) relate(row.id, id, 'Partner of', true)
  for (const [field, label] of [
    ['birthPlace', 'Born in'],
    ['deathPlace', 'Died in'],
  ])
    for (const id of row.fields[field] ?? []) relate(row.id, id, label, false)
}
for (const row of places)
  for (const id of row.fields.partOf ?? []) relate(row.id, id, 'Part of', false)
const normalizedEvents = events.map((row) => {
  const f = row.fields
  const year = Number(String(f.startDate).match(/^-?\d+/)?.[0])
  if (!Number.isFinite(year) || !Number.isFinite(f.sortKey))
    throw new Error(`Invalid event date: ${row.id}`)
  return {
    id: idFor(row.id),
    title: f.title,
    description: plain(f.notes),
    entities: [...new Set([...(f.participants ?? []), ...(f.locations ?? [])])]
      .filter((id) => rawEntities.has(id))
      .map(idFor),
    references: references(f.verses),
    order: f.sortKey,
    date: `${f.rangeFlag ? 'Approximately ' : ''}${year <= 0 ? `${1 - year} BCE` : `${year} CE`} · Theographic chronology`,
    model: 'theographic',
    sources: ['theographic', 'theographic-chronology'],
    warnings: issuesById.get(row.id) ?? [],
    sourceRecord: sourceRecord(row, 'events'),
  }
})
const data = { entities, relationships: [...relations.values()], events: normalizedEvents }
const output = gzipSync(JSON.stringify(data), { level: 9 })
const target = 'resources/bible/theographic'
await mkdir(target, { recursive: true })
await writeFile(`${target}/atlas.json.gz`, output)
await writeFile(
  `${target}/source.json`,
  JSON.stringify(
    {
      repository,
      commit,
      license: 'CC-BY-SA-4.0',
      inputs,
      outputSha256: sha256(output),
      counts: {
        entities: entities.length,
        relationships: relations.size,
        events: normalizedEvents.length,
      },
      crosswalk: curated,
      transformations:
        'Resolved record IDs, mapped OSIS references to bundled KJV, compacted contiguous verses, stripped dictionary Markdown links for plain-text rendering, converted astronomical years to BCE/CE, retained record-level quality warnings, and withheld disputed/invalid/unlocated coordinates. Curated articles and relationships take precedence at runtime. No automatic name matching.',
    },
    null,
    2
  ) + '\n'
)
for (const [from, to] of [
  ['LICENSE', 'LICENSE'],
  ['docs/data-source-bibliography.md', 'bibliography.md'],
  ['docs/chronology-and-dates.md', 'chronology.md'],
  ['data-quality/issues.yaml', 'issues.yaml'],
])
  await copyFile(path.join(source, from), `${target}/${to}`)
await copyFile(path.join(source, 'LICENSE'), 'public/licenses/theographic.txt')
console.log(
  `Imported ${entities.length} people and places, ${relations.size} relationships, ${normalizedEvents.length} events (${output.length} compressed bytes).`
)
