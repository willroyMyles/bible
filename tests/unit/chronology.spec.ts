import { test } from '@japa/runner'
import { readReference } from '#services/bible_reader'
import {
  chronology,
  dateRange,
  eras,
  extent,
  overlaps,
  visibleEra,
  windowAt,
  year,
} from '../../shared/chronology.js'

test('timeline entries are ordered, covered by eras, and link to real KJV passages', ({
  assert,
}) => {
  assert.equal(new Set(chronology.map((item) => item.name)).size, chronology.length)
  for (const [index, entry] of chronology.entries()) {
    assert.isTrue(entry.start >= (chronology[index - 1]?.start ?? extent.start))
    assert.isTrue(entry.kind === 'Event' ? entry.end === entry.start : entry.end > entry.start)
    assert.isTrue(
      eras.some((era) => overlaps(era, entry)),
      entry.name
    )
    if (entry.passage) assert.isNotNull(readReference(entry.passage), entry.passage)
  }
})

test('the time scale crosses from BC to AD in one year and clamps each end', ({ assert }) => {
  assert.equal(year(1) - year(-1), 1)
  assert.equal(dateRange({ start: year(-1), end: year(1) }), '1 BC – AD 1')
  assert.deepEqual(windowAt(-9000, 10000), extent)
  assert.deepEqual(windowAt(400, 1), { start: 369, end: 399 })
  assert.isTrue(
    overlaps(
      chronology.find((item) => item.name === 'Noah')!,
      chronology.find((item) => item.name === 'The Flood')!
    )
  )
})

test('era selection follows the center, with a single transition in each overlap', ({ assert }) => {
  for (const [index, era] of eras.entries()) {
    assert.strictEqual(visibleEra(era), era)
    const next = eras[index + 1]
    if (!next) continue
    const boundary = (era.end + next.start) / 2
    assert.strictEqual(visibleEra(windowAt(boundary - 15.1, 30)), era)
    assert.strictEqual(visibleEra(windowAt(boundary - 14.9, 30)), next)
  }
  const panned = windowAt(-2757.25, 1704)
  assert.equal(panned.start, -2757.25)
  assert.equal(visibleEra(panned).name, 'Patriarchs')
  assert.equal(dateRange(panned), '2,757 BC – 1,053 BC')
})
