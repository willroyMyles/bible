import { readFile } from 'node:fs/promises'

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
    const data = JSON.parse(
      await readFile(new URL(`../../public/atlas-3d/data/${file}.json`, import.meta.url), 'utf8')
    )
    return data.locations as Site[]
  })
)
export const locations = registries.flat()
