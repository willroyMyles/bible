// Natural Earth 1:10m public-domain cultural vectors. Keep the biblical world's local window.
import { readFile, writeFile } from 'node:fs/promises'
const source =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_'
async function vectors(name) {
  if (process.argv[2])
    return JSON.parse(await readFile(process.argv[2] + '/' + name + '.json', 'utf8')).features
  const res = await fetch(source + name + '.geojson')
  if (!res.ok) throw Error(name + ' ' + res.status)
  return (await res.json()).features
}
const inside = ([x, y]) => x >= -10 && x <= 60 && y >= 10 && y <= 48
const round = (point) => point.map((n) => Number(n.toFixed(4)))
const lines = []
for (const { properties, geometry } of await vectors('admin_0_boundary_lines_land')) {
  for (const line of geometry.type === 'LineString'
    ? [geometry.coordinates]
    : geometry.coordinates) {
    let points = []
    const flush = () => {
      if (points.length >= 4)
        lines.push([properties.FEATURECLA.startsWith('International') ? 0 : 1, points])
      points = []
    }
    for (const point of line) {
      if (inside(point)) points.push(...round(point))
      else flush()
    }
    flush()
  }
}
const cities = (await vectors('populated_places_simple'))
  .filter((f) => inside(f.geometry.coordinates))
  .sort(
    (a, b) =>
      a.properties.scalerank - b.properties.scalerank || b.properties.pop_max - a.properties.pop_max
  )
  .map(({ geometry, properties }) => [
    properties.name,
    ...round(geometry.coordinates),
    properties.scalerank,
  ])
await writeFile('public/atlas-3d/data/modern.json', JSON.stringify({ cities, lines }))
console.log(cities.length, 'places and', lines.length, 'boundary segments')
