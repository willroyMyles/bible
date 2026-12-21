import { dateLabel, type Period, type TimelineEntry } from '../../shared/chronology.js'

export const rowHeight = 43
export const barHeight = 32
export type TimelineBar = { left: number; width: number; color: string; row: number }

const colors = ['#226461', '#2e716b', '#3a7970', '#477965', '#597b59', '#657e50']
export function colorFor(entry: TimelineEntry) {
  if (entry.kind === 'Event') return '#bd802b'
  if (entry.kind === 'Reign') return '#945733'
  if (entry.kind === 'Activity') return '#52679a'
  if (!entry.passage) return '#79638a'
  return colors[Math.abs(entry.start) % colors.length]
}

export function layout(entries: TimelineEntry[], range: Period, width: number) {
  if (!width) return { ticks: [], markers: [], rows: [], bars: [], scale: 1 }
  const inset = width < 560 ? 16 : 32
  const length = Math.round(range.end - range.start)
  const scale = (width - inset * 2) / length
  const x = (point: number) => inset + (point - range.start) * scale
  const step =
    [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find((n) => n * scale >= 78) ?? 2000
  const ticks = []
  for (
    let tick = Math.ceil((range.start > 0 ? range.start + 1 : range.start) / step) * step;
    tick <= range.end + 1;
    tick += step
  ) {
    const point = tick > 0 ? tick - 1 : tick
    if (point >= range.start && point <= range.end && x(point) >= 28 && x(point) <= width - 28)
      ticks.push({ left: x(point), label: dateLabel(point) })
  }
  // Crowded events get their own row so even simultaneous dates remain selectable.
  const markers = []
  const rows = []
  let occupied = 0
  for (const entry of entries) {
    const left = x(Math.max(range.start, entry.start))
    const right = x(Math.min(range.end, entry.end))
    const event = entry.kind === 'Event'
    const labelWidth = entry.name.length * 7.6 + 32
    if (event) {
      const labelLeft = Math.min(Math.max(6, left - labelWidth / 2), width - labelWidth - 6)
      if (labelLeft >= occupied) {
        markers.push({ entry, left, labelLeft, labelWidth })
        occupied = labelLeft + labelWidth + 8
        continue
      }
    }
    const size = Math.max(8, right - left)
    const inside = !event && size > labelWidth
    const space = Math.max(left, width - left - size)
    const after = width - left - size >= left
    rows.push({
      entry,
      left,
      width: size,
      row: rows.length,
      color: colorFor(entry),
      inside,
      after,
      space,
      showAge: inside && size >= labelWidth + 60 && entry.kind === 'Life' && !!entry.passage,
      showDates: inside ? size >= labelWidth + 210 : space > labelWidth + 168,
    })
  }
  return { ticks, markers, rows, bars: rows.filter((r) => r.entry.kind !== 'Event'), scale }
}
