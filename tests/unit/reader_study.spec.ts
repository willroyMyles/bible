import { test } from '@japa/runner'
import {
  emptyStudy,
  mergeStudyBackup,
  parseStudyBackup,
  passageSections,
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
  for (const invalid of [
    { ...valid, questions: null },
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
  const data = emptyStudy()
  data.preferences.hiddenTabs = ['sermons', 'analysis']
  assert.deepEqual(parseStudyBackup(data).preferences.hiddenTabs, ['sermons', 'analysis'])
  const malformed = JSON.parse(JSON.stringify(data))
  malformed.preferences.hiddenTabs = ['unknown']
  assert.throws(() => parseStudyBackup(malformed))
})
