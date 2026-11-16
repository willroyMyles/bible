import { test } from '@japa/runner'
import {
  emptyStudy,
  mergeStudyBackup,
  parseStudyBackup,
  type NotebookPage,
} from '../../shared/reader_study.js'
const page: NotebookPage = {
  id: 'page-1',
  title: 'Faith',
  text: 'A connection from the atlas.',
  color: 'blue',
  tags: ['Study'],
  source: { title: 'Jerusalem', href: '/atlas/jerusalem' },
  updatedAt: '2026-11-13T12:00:00.000Z',
}

test('global notebook preserves older backups and merges pages by latest edit', ({ assert }) => {
  const legacy = { ...emptyStudy() } as Record<string, unknown>
  delete legacy.notebook
  assert.deepEqual(parseStudyBackup(legacy).notebook, [])
  const current = { ...emptyStudy(), notebook: [page] }
  assert.deepEqual(parseStudyBackup(current).notebook, [page])
  const incoming = {
    ...emptyStudy(),
    notebook: [{ ...page, text: 'Newer thought', updatedAt: '2026-11-13T13:00:00.000Z' }],
  }
  assert.equal(mergeStudyBackup(current, incoming).notebook[0].text, 'Newer thought')
  assert.equal(mergeStudyBackup(incoming, current).notebook[0].text, 'Newer thought')
})

test('global notebook rejects unsafe source links and invalid imported pages atomically', ({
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
        notebook: [{ ...page, source: { ...page.source, href } }],
      })
    )
  }
  for (const patch of [
    { color: 'invalid' },
    { tags: [''] },
    { text: 123 },
    { updatedAt: 'invalid' },
  ]) {
    assert.throws(() => parseStudyBackup({ ...emptyStudy(), notebook: [{ ...page, ...patch }] }))
  }
  assert.throws(() => parseStudyBackup({ ...emptyStudy(), notebook: [page, page] }))
})
