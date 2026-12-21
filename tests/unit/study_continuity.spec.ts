import { test } from '@japa/runner'
import { validReferences } from '#services/bible_reader'
import { emptyStudy } from '../../shared/reader_study.js'
import { mergeBackup, parseBackup } from '../../shared/study_backup.js'
import { parsePassageQuery } from '../../shared/passage_query.js'

test('both passage searches accept ranges and the picker still accepts partial verses', ({
  assert,
}) => {
  for (const ref of ['John 3:16-18', 'John 3:16–18', 'John 3:16 - 18']) {
    const parsed = parsePassageQuery(ref)!
    assert.isTrue(parsed.matches('John'))
    assert.equal(parsed.endText, '18')
  }
  assert.isNull(parsePassageQuery('John 3:'))
  assert.equal(parsePassageQuery('John 3:', true)?.verseText, '')
  assert.deepEqual(validReferences(['Read Acts 1:6-8; 1 Thessalonians 5:1-8 and John 3:999.']), [
    'Acts 1:6-8',
    '1 Thessalonians 5:1-8',
  ])
})
test('old notebooks import, full backups merge repeatedly without losing plan or place data', ({
  assert,
}) => {
  const old = parseBackup(emptyStudy())
  const local = {
    ...old,
    plans: { basic: { completed: ['first'], lastLesson: 'first' } },
    places: { tyre: { marked: true, text: 'First' } },
  }
  const incoming = {
    ...old,
    plans: { basic: { completed: ['second'], lastLesson: 'second' } },
    places: { tyre: { marked: false, text: 'Second' } },
  }
  const merged = mergeBackup(local, parseBackup(incoming))
  assert.deepEqual(merged.plans.basic.completed, ['first', 'second'])
  assert.deepEqual(merged.places.tyre, { marked: true, text: 'First\n\nSecond' })
  assert.deepEqual(mergeBackup(merged, incoming), merged)
  assert.throws(() => parseBackup({ ...old, places: { tyre: { text: 42 } } }))
  assert.throws(() => parseBackup({ ...old, plans: { basic: { completed: false } } }))
})
