import { test } from '@japa/runner'
import {
  emptyStudy,
  mergeStudyBackup,
  parseStudyBackup,
  type NotebookNote,
} from '../../shared/reader_study.js'
const note: NotebookNote = {
  id: 'note-1',
  title: 'Faith',
  text: 'A connection from the atlas.',
  color: 'blue',
  tags: ['Study'],
  source: { title: 'Jerusalem', href: '/atlas/jerusalem' },
  updatedAt: '2026-11-13T12:00:00.000Z',
}

test('global notebook preserves older backups and merges notes by latest edit', ({ assert }) => {
  const legacy = { ...emptyStudy() } as Record<string, unknown>
  delete legacy.notebook
  assert.deepEqual(parseStudyBackup(legacy).notebook, [])
  const current = { ...emptyStudy(), notebook: [note] }
  assert.deepEqual(parseStudyBackup(current).notebook, [note])
  const incoming = {
    ...emptyStudy(),
    notebook: [{ ...note, text: 'Newer thought', updatedAt: '2026-11-13T13:00:00.000Z' }],
  }
  assert.equal(mergeStudyBackup(current, incoming).notebook[0].text, 'Newer thought')
  assert.equal(mergeStudyBackup(incoming, current).notebook[0].text, 'Newer thought')
})

test('global notebook rejects unsafe source links and invalid imported notes atomically', ({
  assert,
}) => {
  for (const href of [
    'javascript:alert(1)',
    '//example.com',
    '/\\example.com',
    'https://example.com',
  ]) {
    assert.throws(() =>
      parseStudyBackup({
        ...emptyStudy(),
        notebook: [{ ...note, source: { ...note.source, href } }],
      })
    )
  }
  for (const patch of [
    { color: 'invalid' },
    { tags: [''] },
    { text: 123 },
    { updatedAt: 'invalid' },
  ]) {
    assert.throws(() => parseStudyBackup({ ...emptyStudy(), notebook: [{ ...note, ...patch }] }))
  }
  assert.throws(() => parseStudyBackup({ ...emptyStudy(), notebook: [note, note] }))
})

test('questions without a verse retain answers on merge and validate their source', ({
  assert,
}) => {
  const source = { title: 'Lesson', href: '/study-plans/basic/first#question-0' }
  const updatedAt = '2026-11-13T13:00:00.000Z'
  const q = {
    id: 'q',
    question: 'Why?',
    source,
    updatedAt,
    answers: [{ id: 'a', text: 'A thought', updatedAt }],
  }
  const data = parseStudyBackup({ ...emptyStudy(), questions: [q] })
  assert.deepEqual(mergeStudyBackup(data, data).questions, [q])
  for (const href of [
    'javascript:alert(1)',
    '//example.com',
    '/\\example.com',
    'https://example.com',
  ]) {
    assert.throws(() =>
      parseStudyBackup({ ...data, questions: [{ ...q, source: { ...source, href } }] })
    )
  }
})
