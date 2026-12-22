import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import type { AtlasEntity } from '../../shared/study_atlas.js'

export type Site = {
  id: string
  name: string
  aliases: string[]
  references: string[]
  lat: number
  lng: number
}
const registries = await Promise.all(
  ['locations', 'figure-journeys'].map(async (file) => {
    const data = JSON.parse(await readFile(app.publicPath(`atlas-3d/data/${file}.json`), 'utf8'))
    return data.locations as Site[]
  })
)
export const locations = registries.flat()

// The study dictionary and the 3D atlas use different identifiers. References
// distinguish places with the same name, including regions with different centers.
export function mapPlaceId(entry: AtlasEntity, references: string[]) {
  if (entry.kind !== 'place') return
  const name = entry.name.replace(/ \(.+\)$/, '').toLowerCase()
  const sites = locations.filter((site) =>
    [site.name, ...site.aliases].some(
      (alias) => alias.replace(/ \(.+\)$/, '').toLowerCase() === name
    )
  )
  const cited = sites.filter((site) =>
    references.some((ref) => site.references.includes(ref.replace(/^Psalms /, 'Psalm ')))
  )
  if (cited.length === 1) return cited[0].id
  const point = entry.location?.coordinates
  if (!point) return
  const nearby = sites.filter((site) => Math.hypot(site.lat - point[0], site.lng - point[1]) < 0.18)
  return nearby.length === 1 ? nearby[0].id : 'study-' + entry.id
}
