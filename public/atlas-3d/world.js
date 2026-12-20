import { json } from './study.js'

// Keep the atlas's east-west units and origin. Web Mercator stretches north-south
// distances with latitude, so project the overlays and camera into the same space.
const rad = Math.PI / 180
function northing(lat) {
  return Math.asinh(Math.tan(lat * rad)) / rad
}

export function worldMap(canvas, lon0, lat0, cos, refresh) {
  const width = 360 * cos
  const west = (-180 - lon0) * cos
  const origin = northing(lat0)
  const north = (origin - 180) * cos
  const ctx = canvas.getContext('2d')
  const tiles = new Map()
  const error = document.getElementById('tileError')
  const streets = document.getElementById('streets')
  const credit = document.getElementById('tileCredit')
  let geography
  let failedGeography = false

  async function loadGeography() {
    failedGeography = false
    try {
      const { size, land, lakes } = await json('data/world.json')
      geography = { size, land: new Path2D(land), lakes: new Path2D(lakes) }
    } catch {
      failedGeography = true
    }
    invalidate()
    refresh()
  }

  streets.onchange = () => {
    invalidate()
    refresh()
  }
  loadGeography()

  let timer
  let settled = false
  let previousView = ''
  let drawn = ''

  function project(z) {
    return (origin - northing(lat0 - z)) * cos
  }

  function unproject(z) {
    return lat0 - Math.atan(Math.sinh((origin - z / cos) * rad)) / rad
  }

  function clamp(camera, w, h) {
    const aspect = w / h
    camera.s = Math.max((width * h) / (512 * 2 ** 18), Math.min(width / 2, camera.s))
    const dx = Math.min(width / 2, camera.s * aspect)
    camera.x = Math.max(west + dx, Math.min(west + width - dx, camera.x))
    camera.z = Math.max(north + camera.s, Math.min(north + width - camera.s, camera.z))
  }

  function load(key, x, y, count) {
    const image = new Image()
    image.onload = image.onerror = () => {
      drawn = ''
      refresh()
    }
    image.src = 'https://tile.openstreetmap.org/' + key + '.png'
    tiles.set(key, { image, x, y, count })
  }

  function draw(camera, w, h) {
    const scale = (width * h) / (2 * camera.s)
    const left = w / 2 - ((camera.x - west) * scale) / width
    const top = h / 2 - ((camera.z - north) * scale) / width
    // Overlay animations can run for several seconds on a stationary base.
    const frame = [left, top, scale, canvas.width, canvas.height].join('/')
    if (frame === drawn) return
    drawn = frame
    credit.hidden = !streets.checked
    canvas.classList.toggle('streets', streets.checked)
    if (!streets.checked) {
      error.hidden = !failedGeography
      if (geography) {
        // Use the same world extent as the street tiles, so changing layers
        // leaves every marker at the same point on the coastline.
        const ratio = canvas.width / w
        const unit = (scale / geography.size) * ratio
        ctx.save()
        ctx.fillStyle = '#b5d7df'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(unit, 0, 0, unit, left * ratio, top * ratio)
        ctx.fillStyle = '#f7f3e9'
        ctx.fill(geography.land, 'evenodd')
        ctx.fillStyle = '#b5d7df'
        ctx.fill(geography.lakes, 'evenodd')
        ctx.restore()
      } else ctx.clearRect(0, 0, canvas.width, canvas.height)
      return
    }
    const zoom = Math.min(18, Math.max(0, Math.round(Math.log2(scale / 256))))
    const count = 2 ** zoom
    const size = scale / count
    const x0 = Math.max(0, Math.floor(-left / size))
    const x1 = Math.min(count, Math.ceil((w - left) / size))
    const y0 = Math.max(0, Math.floor(-top / size))
    const y1 = Math.min(count, Math.ceil((h - top) / size))

    // During a flight or pinch, reuse the last tiles. Only request the visible
    // area once the camera settles, never the whole route through the map.
    const view = [zoom, x0, x1, y0, y1].join('/')
    if (view !== previousView) {
      previousView = view
      settled = false
      clearTimeout(timer)
      timer = setTimeout(() => {
        settled = true
        drawn = ''
        refresh()
      }, 120)
    }
    let missing = false
    let failed = false
    const visible = new Set()
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const key = zoom + '/' + x + '/' + y
        visible.add(key)
        if (settled && !tiles.has(key)) load(key, x, y, count)
        const image = tiles.get(key)?.image
        if (!image?.naturalWidth) {
          missing = true
          if (image?.complete) failed = true
        }
      }
    }
    error.hidden = !failed
    const ratio = canvas.width / w
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    function paint({ image, x, y, count: level }) {
      if (!image.naturalWidth) return
      const edgeX = (i) => Math.round((left + (i * scale) / level) * ratio)
      const edgeY = (i) => Math.round((top + (i * scale) / level) * ratio)
      const l = edgeX(x)
      const t = edgeY(y)
      ctx.drawImage(image, l, t, edgeX(x + 1) - l, edgeY(y + 1) - t)
    }
    for (const [key, tile] of tiles) {
      if (visible.has(key)) continue
      if (!missing || tiles.size > visible.size * 3) tiles.delete(key)
      else paint(tile)
    }
    for (const key of visible) {
      const tile = tiles.get(key)
      if (tile) paint(tile)
    }
  }

  document.getElementById('retryTiles').onclick = () => {
    if (!streets.checked) {
      error.hidden = true
      loadGeography()
      return
    }
    for (const [key, { image }] of tiles) {
      if (image.complete && !image.naturalWidth) tiles.delete(key)
    }
    drawn = ''
    refresh()
  }
  function invalidate() {
    drawn = ''
  }
  return { project, unproject, clamp, draw, invalidate }
}
