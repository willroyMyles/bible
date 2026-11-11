import { test } from '@japa/runner'
import { emptyStudy, type Annotation } from '../../shared/reader_study.js'
import {
  studyMetrics,
  wordCount,
  plainText,
  type DashboardLibrary,
} from '../../shared/dashboard.js'
import {
  applyActivity,
  activityMetrics,
  emptyActivity,
  parseActivity,
  studyChanges,
  localDay,
  dayOffset,
} from '../../shared/study_activity.js'

const library: DashboardLibrary = {
  translations: [
    {
      code: 'kjv',
      name: 'KJV',
      counts: { john: [3, 2], genesis: [2] },
      exceptions: {},
      metrics: [],
    },
    {
      code: 'web',
      name: 'WEB',
      counts: { john: [2, 2], genesis: [2] },
      exceptions: { 'john:1': [1, 3] },
      metrics: [],
    },
  ],
  groups: [],
  namesAvailable: false,
  namesUpdatedAt: null,
}
const stamp = '2026-11-11T12:00:00Z'
const annotation: Annotation = {
  id: 'a1',
  book: 'john',
  chapter: 1,
  start: 1,
  end: 2,
  translation: 'kjv',
  set: 'Study',
  color: 'yellow',
  underline: true,
  note: 'Love gives freely.',
  tags: ['Love'],
  quote: '',
  updatedAt: stamp,
}
const value = (
  result: ReturnType<typeof studyMetrics>,
  label: string,
  group = 'Reading progress'
) => result.groups.find((g) => g.title === group)!.metrics.find((m) => m.label === label)!.value

test('dashboard deduplicates translations, validates numbered verses, and never mistakes visits for completion', ({
  assert,
}) => {
  const data = emptyStudy()
  data.history = [
    {
      book: 'john',
      chapter: 1,
      translation: 'kjv',
      verse: 1,
      completed: [1, 1, 2, 99],
      updatedAt: stamp,
    },
    { book: 'john', chapter: 1, translation: 'web', verse: 1, completed: [1, 3], updatedAt: stamp },
    { book: 'john', chapter: 2, translation: 'kjv', verse: 1, completed: [], updatedAt: stamp },
    { book: 'missing', chapter: 1, translation: 'kjv', verse: 1, completed: [1], updatedAt: stamp },
  ]
  const result = studyMetrics(data, library)
  assert.equal(value(result, 'Chapters opened'), 2)
  assert.equal(value(result, 'Chapters completed'), 1)
  assert.equal(value(result, 'Verses marked read'), 3)
  assert.equal(value(result, 'Books opened'), 1)
  assert.equal(value(result, 'Chapters completed', 'New Testament'), 1)
  assert.equal(value(result, 'Chapters completed', 'Old Testament'), 0)
  assert.equal(result.translationProgress.find((t) => t.code === 'web')!.verses, 2)
  // Same number of marks as WEB verses, but verse 2 does not exist in this chapter.
  data.history = [{ ...data.history[1], completed: [1, 2] }]
  assert.equal(value(studyMetrics(data, library), 'Chapters completed'), 0)
  // Marks spread between versions do not falsely complete a chapter in either one.
  data.history = [
    { ...data.history[0], translation: 'kjv', completed: [1, 2] },
    { ...data.history[0], translation: 'web', completed: [3] },
  ]
  assert.equal(value(studyMetrics(data, library), 'Chapters completed'), 0)
})

test('notebook metrics separate notes, highlights, answered questions, blank drafts, and unique coverage', ({
  assert,
}) => {
  const data = emptyStudy()
  data.tags = [
    { name: 'Love', color: '#ffffff' },
    { name: 'Unused', color: '#ffffff' },
  ]
  data.annotations = [
    annotation,
    {
      ...annotation,
      id: 'a2',
      start: 2,
      end: 3,
      note: '   ',
      tags: [],
      color: '',
      underline: false,
    },
  ]
  data.questions = [
    {
      id: 'q1',
      book: 'john',
      chapter: 1,
      start: 1,
      end: 1,
      translation: 'kjv',
      quote: '',
      question: 'Why love?',
      answers: [{ id: 'a1', text: 'Love gives.', updatedAt: stamp }],
      updatedAt: stamp,
    },
  ]
  data.sermons = [
    {
      id: 's1',
      title: 'A sermon',
      speaker: 'Speaker',
      date: '2026-11-11',
      html: '<p>Grace &amp; truth</p><script>not counted</script>',
      updatedAt: stamp,
    },
    {
      id: 's2',
      title: '',
      speaker: ' speaker ',
      date: '',
      html: '<p>&nbsp;</p>',
      updatedAt: stamp,
    },
  ]
  const result = studyMetrics(data, library)
  assert.equal(value(result, 'Notes', 'Annotations & notes'), 1)
  assert.equal(value(result, 'Annotated verse positions', 'Annotations & notes'), 3)
  assert.equal(value(result, 'Unused tags', 'Annotations & notes'), 1)
  assert.equal(value(result, 'Answer coverage', 'Questions & answers'), 100)
  assert.equal(value(result, 'Blank sermon drafts', 'Sermon notebook & writing'), 1)
  assert.equal(value(result, 'Named speakers', 'Sermon notebook & writing'), 1)
  assert.equal(value(result, 'Total written words', 'Sermon notebook & writing'), 9)
  assert.equal(wordCount(plainText('<p>One</p><p>two</p>')), 2)
})

test('empty dashboard totals are finite and no data creates no completion', ({ assert }) => {
  const result = studyMetrics(emptyStudy(), library)
  assert.equal(value(result, 'Chapters completed'), 0)
  assert.equal(value(result, 'Verse coverage'), 0)
  for (const group of result.groups)
    for (const metric of group.metrics)
      assert.isTrue(metric.value === null || Number.isFinite(metric.value))
})

test('activity uses browser-wide inactivity sessions and distinct discoveries without saving query text', ({
  assert,
}) => {
  const at = new Date('2026-11-11T12:00:00Z')
  let data = applyActivity(
    emptyActivity(at),
    [
      { event: 'views', tool: 'bible' },
      { event: 'chapterVisits', unique: { kind: 'chapters', id: 'john:3' } },
    ],
    at
  )
  data = applyActivity(
    data,
    [
      { event: 'seconds', count: 10, tool: 'bible' },
      { event: 'chapterVisits', unique: { kind: 'chapters', id: 'john:3' } },
    ],
    new Date(at.getTime() + 10000)
  )
  assert.equal(data.days[localDay(at)].counts.sessions, 1)
  assert.lengthOf(data.unique.chapters, 1)
  data = applyActivity(
    data,
    [{ event: 'views', tool: 'dashboard' }],
    new Date(at.getTime() + 31 * 60000)
  )
  assert.equal(data.days[localDay(at)].counts.sessions, 2)
  assert.deepEqual(parseActivity(JSON.parse(JSON.stringify(data))), data)
  assert.throws(() => parseActivity({ ...data, days: { bad: {} } }))
  assert.throws(() => parseActivity({ ...data, unique: null }))
  const invalid = structuredClone(data)
  invalid.days[localDay(at)].counts.seconds = -1
  assert.throws(() => parseActivity(invalid))
})

test('activity ranges, prior periods, streak gaps and yesterday grace use calendar days', ({
  assert,
}) => {
  const now = new Date(2026, 10, 11, 12)
  let data = emptyActivity(now)
  for (const offset of [-9, -8, -3, -2, -1]) {
    const date = new Date(`${dayOffset(now, offset)}T12:00:00`)
    data = applyActivity(
      data,
      [
        { event: 'seconds', count: 60, tool: 'bible' },
        { event: 'views', tool: 'bible' },
      ],
      date
    )
  }
  const result = activityMetrics(data, 7, now)
  assert.equal(result.counts.seconds, 180)
  assert.equal(result.comparison.seconds, 120)
  assert.equal(result.streak, 3)
  assert.equal(result.longest, 3)
  assert.equal(result.activeDays, 3)
  assert.equal(result.usage.find((t) => t.id === 'bible')!.views, 3)
  assert.equal(activityMetrics(data, 0, now).counts.seconds, 300)
  assert.equal(activityMetrics(data, 7, new Date(`${dayOffset(now, 1)}T12:00:00`)).streak, 0)
})

test('saved changes count real creates, edits, removals and answers without counting cursor saves', ({
  assert,
}) => {
  const before = emptyStudy()
  before.annotations = [annotation]
  before.history = [
    { book: 'john', chapter: 1, translation: 'kjv', verse: 1, completed: [1, 2], updatedAt: stamp },
  ]
  const after = structuredClone(before)
  after.annotations[0].updatedAt = '2026-11-12T12:00:00Z'
  after.history[0].verse = 2
  assert.deepEqual(studyChanges(before, after), [])
  after.annotations[0].note = 'A new reflection'
  after.history[0].completed = [2, 3]
  const counts = Object.fromEntries(studyChanges(before, after).map((e) => [e.event, e.count]))
  assert.deepEqual(counts, { annotationsEdited: 1, versesMarked: 1, versesUnmarked: 1 })
  const deleted = structuredClone(after)
  deleted.annotations = []
  assert.deepEqual(studyChanges(after, deleted), [{ event: 'annotationsDeleted', count: 1 }])
})
