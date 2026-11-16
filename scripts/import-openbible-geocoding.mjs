// Usage: node scripts/import-openbible-geocoding.mjs /path/to/Bible-Geocoding-Data
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import path from 'node:path'

const commit = '7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f'
const repository = 'https://github.com/openbibleinfo/Bible-Geocoding-Data'
const source = process.argv[2]
if (!source) throw new Error('Supply a local Bible-Geocoding-Data checkout')
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const inputs = {}
async function input(file) {
  const raw = await readFile(path.join(source, file))
  const pinned = execFileSync('git', ['-C', source, 'show', `${commit}:${file}`], {
    maxBuffer: 30 * 1024 * 1024,
  })
  if (sha256(raw) !== sha256(pinned)) throw new Error(`Modified source: ${file}`)
  inputs[file] = { sha256: sha256(raw) }
  return raw.toString('utf8')
}
const rows = (await input('data/ancient.jsonl')).trim().split('\n').map(JSON.parse)
const license = await input('license.txt')
const books = JSON.parse(await readFile('resources/bible/kjv.json', 'utf8'))
const skippedReferences = []
const remappedReferences = []
const places = rows
  .map((row) => {
    const references = (row.verses ?? [])
      .filter((verse) => verse.translations?.includes('kjv'))
      .flatMap((verse) => {
        const book = books[Number(verse.sort.slice(0, 2)) - 1]
        const osis = verse.alternate_verses?.kjv ?? verse.osis
        const [, chapter, number] = osis.split('.')
        if (!book?.chapters[Number(chapter) - 1]?.[Number(number) - 1]) {
          skippedReferences.push({ id: row.id, osis })
          return []
        }
        if (verse.alternate_verses?.kjv)
          remappedReferences.push({ id: row.id, from: verse.osis, to: osis })
        return [`${book.name} ${Number(chapter)}:${Number(number)}`]
      })
    // Keep distinct source identities and every resolved candidate. Do not merge by name.
    const candidates = new Map()
    for (const identification of row.identifications) {
      for (const resolution of identification.resolutions ?? []) {
        if (!resolution.lonlat || resolution.special) continue
        const [lon, lat] = resolution.lonlat.split(',').map(Number)
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          Math.abs(lat) > 90 ||
          Math.abs(lon) > 180
        )
          throw new Error(`Invalid coordinates: ${row.id}`)
        const association = row.modern_associations?.[resolution.modern_basis_id]
        if (!association) throw new Error(`Missing modern association: ${row.id}`)
        const key = `${resolution.modern_basis_id}:${resolution.lonlat}:${resolution.lonlat_type}`
        candidates.set(key, {
          id: key,
          modernName: association.name,
          coordinates: [lat, lon],
          score: association.score,
          precision: resolution.lonlat_type,
        })
      }
    }
    return {
      id: row.id,
      name: row.friendly_id,
      aliases: Object.keys(row.translation_name_counts ?? {}),
      types: row.types,
      url: `https://www.openbible.info/geo/ancient/${row.id}/${row.url_slug}`,
      references: [...new Set(references)],
      candidates: [...candidates.values()].sort(
        (a, b) => b.score - a.score || a.id.localeCompare(b.id)
      ),
    }
  })
  .sort((a, b) => a.name.localeCompare(b.name))
if (places.length !== 1342 || new Set(places.map((place) => place.id)).size !== places.length)
  throw new Error('Unexpected source catalog or duplicate IDs')
const output = gzipSync(JSON.stringify(places), { level: 9 })
const directory = 'resources/bible/openbible-geocoding'
await mkdir(directory, { recursive: true })
await writeFile(`${directory}/places.json.gz`, output)
await writeFile('public/licenses/openbible-geocoding.txt', license)
const manifest = {
  repository,
  commit,
  license: 'CC BY 4.0',
  attribution: 'OpenBible.info',
  inputs,
  output: {
    sha256: sha256(output),
    places: places.length,
    mapped: places.filter((place) => place.candidates.length).length,
  },
  transformations: [
    'Preserve ancient IDs; no name-based identity merging with Study Atlas.',
    'Convert source longitude,latitude to Leaflet latitude,longitude. Deduplicate identical resolved candidates and sort by source modern-association score.',
    'Keep unresolved places without a marker. Points for regions, paths, and uncertain areas remain representative locators, not boundaries.',
    'Only KJV-tagged references are linked; apply explicit KJV alternate verse mappings and validate against bundled KJV.',
    'Images and polygon geometry are not imported. Default map shows the highest-scored candidate; alternatives are optional.',
  ],
  remappedReferences,
  skippedReferences,
}
await writeFile(`${directory}/source.json`, JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify(manifest.output))
