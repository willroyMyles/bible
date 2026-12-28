import { test } from '@japa/runner'
import { bookCatalog } from '../../shared/bible_catalog.js'
import { chronological, planUrl } from '../../shared/reading_plan.js'
import {
  readingDuration,
  emptyStudy,
  parseStudyBackup,
  mergeStudyBackup,
  readingId,
  type ReadingItem,
} from '../../shared/reader_study.js'

test('chronological readings cover every chapter once with valid transitions', ({ assert }) => {
  const expected = bookCatalog.flatMap((b) =>
    Array.from({ length: b.chapters }, (_, i) => b.id + ':' + (i + 1))
  )
  const keys = chronological.map((ch) => ch.book + ':' + ch.chapter)
  assert.deepEqual([...keys].sort(), expected.sort())
  assert.lengthOf(keys, 1189)
  assert.equal(
    planUrl(chronological[11], 'bsb'),
    '/bible?book=job&chapter=1&translation=bsb&plan=chronological'
  )
  assert.equal(keys.at(-1), 'revelation:22')
})

test('legacy notebooks load and saved passages merge by list, range and translation', ({
  assert,
}) => {
  const legacy = JSON.parse(JSON.stringify(emptyStudy()))
  delete legacy.readingItems
  delete legacy.preferences.readingPace
  delete legacy.preferences.autoMarkVerses
  assert.deepEqual(parseStudyBackup(legacy), emptyStudy())
  const local = emptyStudy()
  const target = { book: 'john', chapter: 3, verse: 16, endVerse: 18, translation: 'bsb' as const }
  const item: ReadingItem = {
    ...target,
    label: 'Morning',
    kind: 'bookmark',
    order: 0,
    id: readingId('bookmark', target),
    updatedAt: '2026-12-10T00:00:00Z',
  }
  local.readingItems.push(item)
  const incoming = emptyStudy()
  incoming.readingItems.push(
    { ...item, label: 'Evening', updatedAt: '2026-12-11T00:00:00Z' },
    { ...item, kind: 'queue', id: readingId('queue', target) }
  )
  const merged = parseStudyBackup(mergeStudyBackup(local, incoming))
  assert.deepEqual(merged.readingItems, incoming.readingItems)
  for (const patch of [
    { chapter: 22 },
    { endVerse: 15 },
    { id: 'bad' },
    { order: -1 },
    { label: 'x'.repeat(101) },
  ]) {
    assert.throws(() => parseStudyBackup({ ...local, readingItems: [{ ...item, ...patch }] }))
  }
  assert.throws(() => parseStudyBackup({ ...local, readingItems: [item, item] }))
})

test('time estimates round up at the selected pace', ({ assert }) => {
  assert.equal(readingDuration(200, 200), '1 min')
  assert.equal(readingDuration(201, 200), '2 min')
  assert.equal(readingDuration(12000, 200), '1 hr')
  assert.equal(readingDuration(12001, 100), '2 hr 1 min')
})
