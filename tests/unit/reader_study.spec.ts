import { test } from '@japa/runner'
import {
  changeStudyTag,
  emptyStudy,
  mergeStudyBackup,
  parseStudyBackup,
  passageSections,
  progressChanges,
  withOutsideReading,
  type Annotation,
  type StudyQuestion,
} from '../../shared/reader_study.js'

const annotation = (patch: Partial<Annotation> = {}): Annotation => ({
  id: 'a1',
  book: 'john',
  chapter: 3,
  start: 16,
  end: 18,
  translation: 'kjv',
  set: 'Study',
  color: 'yellow',
  underline: false,
  note: 'Grace',
  tags: [],
  quote: 'For God so loved the world',
  updatedAt: '2026-11-10T12:00:00Z',
  ...patch,
})

const question = (patch: Partial<StudyQuestion> = {}): StudyQuestion => ({
  id: 'q1',
  book: 'john',
  chapter: 3,
  start: 16,
  end: 18,
  translation: 'kjv',
  quote: 'For God so loved the world',
  question: 'What does this reveal about love?',
  answers: [{ id: 'answer1', text: 'Love gives.', updatedAt: '2026-11-11T10:00:00Z' }],
  updatedAt: '2026-11-11T10:00:00Z',
  ...patch,
})

test('backups retain annotations and reading history for additional translations', ({ assert }) => {
  for (const translation of ['rv', 'webu', 'wmb', 'wmbbe'] as const) {
    const data = emptyStudy()
    data.annotations = [annotation({ translation, book: 'acts', chapter: 8, start: 38, end: 38 })]
    data.history = [
      {
        translation,
        book: 'acts',
        chapter: 8,
        verse: 38,
        completed: [38, 39, 40],
        updatedAt: '2026-11-13T12:00:00Z',
      },
    ]
    assert.deepEqual(parseStudyBackup(JSON.parse(JSON.stringify(data))), data)
    assert.deepEqual(mergeStudyBackup(emptyStudy(), data).annotations, data.annotations)
  }
})

test('Q&A backups accept legacy notebooks and reject malformed questions or answers', ({
  assert,
}) => {
  const { questions: omittedQuestions, ...legacy } = emptyStudy()
  assert.deepEqual(parseStudyBackup(legacy).questions, [])
  const valid = { ...emptyStudy(), questions: [question()] }
  assert.deepEqual(parseStudyBackup(valid), valid)
  const colored = { ...valid, questions: [question({ color: 'purple' })] }
  assert.deepEqual(parseStudyBackup(colored), colored)
  assert.deepEqual(mergeStudyBackup(emptyStudy(), colored).questions, colored.questions)
  for (const invalid of [
    { ...valid, questions: null },
    { ...valid, questions: [question({ tags: ['unknown'] })] },
    { ...valid, questions: [{ ...question(), color: 'invalid' }] },
    { ...valid, questions: [question(), question()] },
    { ...valid, questions: [question({ question: '  ' })] },
    { ...valid, questions: [question({ end: 15 })] },
    { ...valid, questions: [question({ book: 'missing' })] },
    { ...valid, questions: [question({ answers: [{ ...question().answers[0], text: '  ' }] })] },
    {
      ...valid,
      questions: [question({ answers: [question().answers[0], question().answers[0]] })],
    },
  ])
    assert.throws(() => parseStudyBackup(invalid), /valid Bible study backup/)
})

test('Q&A backup merge retains independent answers and newer edits without duplicating them', ({
  assert,
}) => {
  const current = { ...emptyStudy(), questions: [question()] }
  const incoming = {
    ...emptyStudy(),
    questions: [
      question({
        question: 'An older question',
        updatedAt: '2026-11-10T10:00:00Z',
        answers: [
          { ...question().answers[0], text: 'An older answer', updatedAt: '2026-11-10T10:00:00Z' },
          { id: 'answer2', text: 'Love acts.', updatedAt: '2026-11-10T10:00:00Z' },
        ],
      }),
    ],
  }
  const merged = mergeStudyBackup(current, incoming)
  assert.equal(merged.questions[0].question, current.questions[0].question)
  assert.deepEqual(
    merged.questions[0].answers.map((a) => a.text),
    ['Love gives.', 'Love acts.']
  )
  assert.deepEqual(mergeStudyBackup(merged, incoming), merged)
  assert.deepEqual(parseStudyBackup(merged), merged)
})

test('study backup validates before mutation and rejects corrupt or unsafe-shaped input', ({
  assert,
}) => {
  const valid = emptyStudy()
  valid.annotations = [annotation()]
  assert.deepEqual(parseStudyBackup(JSON.parse(JSON.stringify(valid))), valid)
  const invalid = [
    null,
    {},
    { ...valid, schema: 2 },
    { ...valid, sets: [] },
    { ...valid, activeSet: 'Missing' },
    { ...valid, preferences: { ...valid.preferences, fontSize: 500 } },
    { ...valid, preferences: { ...valid.preferences, autoMarkVerses: 'yes' } },
    { ...valid, preferences: { ...valid.preferences, text: 'url(https://example.com)' } },
    { ...valid, annotations: [annotation({ book: 'missing' })] },
    { ...valid, annotations: [annotation({ chapter: 999 })] },
    { ...valid, annotations: [annotation({ end: 15 })] },
    { ...valid, annotations: [annotation({ tags: ['missing'] })] },
    { ...valid, annotations: [annotation(), annotation()] },
  ]
  for (const input of invalid)
    assert.throws(() => parseStudyBackup(input), /valid Bible study backup/)
  assert.equal(valid.annotations[0].note, 'Grace')
})

test('backup merging is idempotent, preserves current notes, reconciles tags and reading progress', ({
  assert,
}) => {
  const current = emptyStudy()
  current.tags = [{ name: 'Grace', color: '#aabbcc' }]
  current.annotations = [annotation({ note: 'Newer', tags: ['Grace'] })]
  current.history = [
    {
      book: 'john',
      chapter: 3,
      translation: 'kjv',
      verse: 18,
      completed: [16, 17],
      updatedAt: '2026-11-10T12:00:00Z',
    },
  ]
  const incoming = emptyStudy()
  incoming.tags = [{ name: 'grace', color: '#112233' }]
  incoming.questions = [question({ tags: ['grace'] })]
  incoming.annotations = [
    annotation({ note: 'Older', updatedAt: '2026-11-09T12:00:00Z' }),
    annotation({ id: 'a2', tags: ['grace'] }),
  ]
  incoming.history = [
    { ...current.history[0], verse: 16, completed: [16, 18], updatedAt: '2026-11-09T12:00:00Z' },
  ]
  const merged = mergeStudyBackup(current, incoming)
  assert.lengthOf(merged.annotations, 2)
  assert.equal(merged.annotations[0].note, 'Newer')
  assert.deepEqual(merged.annotations[1].tags, ['Grace'])
  assert.deepEqual(merged.questions[0].tags, ['Grace'])
  assert.deepEqual(merged.history[0].completed, [16, 17, 18])
  assert.equal(merged.history[0].verse, 18)
  assert.deepEqual(mergeStudyBackup(merged, incoming), merged)
  assert.deepEqual(parseStudyBackup(merged), merged)
})

test('passage sections preserve every verse and respect gaps and paragraph starts', ({
  assert,
}) => {
  assert.deepEqual(passageSections([1, 2, 3, 5, 6, 7], [1, 3, 6]), [
    [1, 2],
    [3, 5],
    [6, 7],
  ])
  assert.deepEqual(passageSections([1, 2, 3], []), [[1, 2, 3]])
  assert.deepEqual(passageSections([], [1]), [])
})

test('reader tab settings support older backups and reject unknown tab identifiers', ({
  assert,
}) => {
  const legacy = JSON.parse(JSON.stringify(emptyStudy()))
  delete legacy.preferences.hiddenTabs
  assert.deepEqual(parseStudyBackup(legacy).preferences.hiddenTabs, [])
  legacy.preferences.hiddenTabs = ['annotations', 'threads']
  assert.deepEqual(parseStudyBackup(legacy).preferences.hiddenTabs, ['threads'])
  const data = emptyStudy()
  data.preferences.hiddenTabs = ['sermons', 'analysis']
  assert.deepEqual(parseStudyBackup(data).preferences.hiddenTabs, ['sermons', 'analysis'])
  const malformed = JSON.parse(JSON.stringify(data))
  malformed.preferences.hiddenTabs = ['unknown']
  assert.throws(() => parseStudyBackup(malformed))
})

test('outside reading merges duplicate verses and keeps real positions across backup merges', ({
  assert,
}) => {
  const current = emptyStudy()
  const visit = {
    book: 'john',
    chapter: 3,
    translation: 'kjv' as const,
    verse: 16,
    endVerse: 18,
    completed: [16],
    updatedAt: '2026-11-01T10:00:00Z',
  }
  current.history.push(visit)
  const verses = [16, 17].map((verse) => ({ book: 'john', chapter: 3, verse }))
  const time = '2026-12-01T12:00:00Z'
  const expected = { ...visit, completed: [16, 17] }
  const updated = withOutsideReading(current, 'kjv', verses, time)
  assert.deepEqual(updated.history, [expected])
  assert.deepEqual(current.history[0].completed, [16])
  const separate = withOutsideReading(updated, 'bsb', verses, time)
  assert.deepEqual(separate.history[0], expected)
  assert.isTrue(separate.history[1].progressOnly)
  const outside = parseStudyBackup(withOutsideReading(emptyStudy(), 'kjv', verses, time))
  for (const merged of [mergeStudyBackup(current, outside), mergeStudyBackup(outside, current)]) {
    assert.deepEqual(merged.history, [expected])
  }
})

test('old backups cannot restore deleted pages or override later progress decisions', ({
  assert,
}) => {
  const old = emptyStudy()
  const updatedAt = '2026-01-01T00:00:00Z'
  old.notebook.push({
    id: 'one',
    title: 'A',
    text: 'B',
    tags: [],
    color: '',
    updatedAt,
    source: { title: 'Home', href: '/' },
  })
  old.history.push({
    book: 'john',
    chapter: 3,
    verse: 16,
    translation: 'kjv',
    completed: [16, 17],
    updatedAt,
  })
  const cleared = emptyStudy()
  const at = '2026-02-01T00:00:00Z'
  cleared.deletedPages = [{ id: 'one', updatedAt: at }]
  cleared.history.push({
    ...old.history[0],
    completed: [17],
    ...progressChanges(old.history[0], [16], false, at),
  })
  for (const merged of [mergeStudyBackup(old, cleared), mergeStudyBackup(cleared, old)]) {
    const result = parseStudyBackup(merged)
    assert.isEmpty(result.notebook)
    assert.deepEqual(result.history[0].completed, [17])
    const read = withOutsideReading(
      result,
      'kjv',
      [{ book: 'john', chapter: 3, verse: 16 }],
      '2026-03-01T00:00:00Z'
    )
    assert.include(mergeStudyBackup(read, cleared).history[0].completed, 16)
  }
})

test('tag renames, merges and removals keep questions and annotations in sync', ({ assert }) => {
  const data = emptyStudy()
  data.tags = [
    { name: 'Grace', color: '#abc123' },
    { name: 'Gift', color: '#123abc' },
  ]
  data.annotations = [annotation({ tags: ['Gift'] })]
  data.questions = [question({ tags: ['Grace', 'Gift'] }), question({ id: 'legacy' })]
  const time = new Date().toISOString()
  const renamed = changeStudyTag(data, 'Gift', 'Love', time)
  assert.deepEqual(renamed.questions[0].tags, ['Grace', 'Love'])
  const merged = changeStudyTag(renamed, 'Love', 'grace', time)
  assert.deepEqual(merged.questions[0].tags, ['Grace'])
  assert.deepEqual(merged.annotations[0].tags, ['Grace'])
  const removed = parseStudyBackup(changeStudyTag(merged, 'Grace', null, time))
  assert.deepEqual(removed.questions[0].tags, [])
  assert.deepEqual(removed.annotations[0].tags, [])
  assert.deepEqual(removed.questions[1], data.questions[1])
})
