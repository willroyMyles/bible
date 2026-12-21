import { json } from './study.js'

export function modernLayer(check, status, refresh) {
  let data
  check.onchange = async () => {
    if (check.checked && !data) {
      status.textContent = 'Loading modern geography…'
      try {
        data = await json('data/modern.json')
        // Batch strokes by style instead of drawing every segment separately on camera movement.
        data.lines = [0, 1].map((kind) =>
          data.lines.filter((row) => row[0] === kind).map((row) => row[1])
        )
        status.textContent =
          'Natural Earth · dashed lines show disputed or other boundaries. Approximate, for orientation only.'
      } catch {
        check.checked = false
        status.textContent = 'Modern geography unavailable. Check again to retry.'
      }
    }
    refresh()
  }
  return function draw(c, project, width, height, scale, boxes, largeLabels) {
    if (!data || !check.checked) return
    c.save()
    for (const [kind, lines] of data.lines.entries()) {
      c.beginPath()
      for (const points of lines) {
        for (let i = 0; i < points.length; i += 2) {
          const [x, y] = project(points[i], points[i + 1])
          if (i) c.lineTo(x, y)
          else c.moveTo(x, y)
        }
      }
      c.setLineDash(kind ? [4, 5] : [])
      c.lineWidth = 3
      c.strokeStyle = '#fffaf2ab'
      c.stroke()
      c.lineWidth = 1.5
      c.strokeStyle = '#153950'
      c.stroke()
    }
    c.setLineDash([])
    const size = largeLabels ? 18 : 15
    c.font = '500 ' + size + 'px "Instrument Sans",sans-serif'
    c.lineWidth = 3.5
    c.strokeStyle = '#fffaf2'
    c.fillStyle = '#153950'
    for (const [name, lng, lat, rank] of data.cities) {
      if (rank > Math.max(2, 9 - Math.log2(scale) * 2)) continue
      const [x, y] = project(lng, lat)
      if (x < 4 || y < size || x > width || y > height - 8) continue
      const span = c.measureText(name).width
      const start = [x + 10, x - span - 10].find(
        (left) =>
          left > 3 &&
          left + span < width - 3 &&
          !boxes.some(
            ([l, t, r, b]) => left - 3 < r && left + span + 3 > l && y - size < b && y + 8 > t
          )
      )
      if (start == null) continue
      boxes.push([Math.min(start - 3, x - 4), y - size, Math.max(x + 4, start + span + 3), y + 8])
      c.strokeRect(x - 2, y - 2, 4, 4)
      c.fillRect(x - 2, y - 2, 4, 4)
      c.strokeText(name, start, y + 4)
      c.fillText(name, start, y + 4)
    }
    c.restore()
  }
}
