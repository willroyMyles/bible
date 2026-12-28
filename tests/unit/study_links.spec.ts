import { test } from '@japa/runner'
import {
  changeStudyTag,
  emptyStudy,
  mergeStudyBackup,
  parseStudyBackup,
} from '../../shared/reader_study.js'
import { editChain, type StudyLink } from '../../shared/study_links.js'

const time = '2026-12-01T00:00:00.000Z'
const later = '2026-12-02T00:00:00.000Z'
const card = (id: string): StudyLink => ({
  id,
  target: { kind: 'Notebook', href: '/study-notes?question=' + id },
  reflection: 'Why ' + id,
})
const initial = () => ({
  ...emptyStudy(),
  chains: [{ id: 'first', links: ['a', 'b', 'c', 'd'].map(card), updatedAt: time }],
})

test('splitting preserves order, sources and reflections, even across backup merges', ({
  assert,
}) => {
  const before = initial()
  const split = editChain(before, 'first', { type: 'split', after: 'b', newId: 'second' }, later)
  assert.deepEqual(
    split.chains.map((chain) => chain.links),
    [
      [card('a'), card('b')],
      [card('c'), card('d')],
    ]
  )
  assert.deepEqual(before, initial())
  assert.deepEqual(mergeStudyBackup(before, parseStudyBackup(split)).chains, split.chains)
  const joined = editChain(
    split,
    'first',
    { type: 'join', otherId: 'second' },
    '2026-12-03T00:00:00Z'
  )
  assert.deepEqual(
    mergeStudyBackup(joined, split).chains.map((c) => c.links),
    [before.chains[0].links, []]
  )
})

test('inserting and removing change only the selected card, including singleton chains', ({
  assert,
}) => {
  const inserted = editChain(
    initial(),
    'first',
    { type: 'insert', after: 'b', link: card('x') },
    later
  )
  assert.deepEqual(
    inserted.chains[0].links.map((l) => l.id),
    ['a', 'b', 'x', 'c', 'd']
  )
  assert.deepEqual(
    editChain(inserted, 'first', { type: 'remove', linkId: 'x' }, later).chains[0].links,
    initial().chains[0].links
  )
  const split = editChain(initial(), 'first', { type: 'split', after: 'a', newId: 'other' }, later)
  const removed = editChain(split, 'first', { type: 'remove', linkId: 'a' }, '2026-12-04T00:00:00Z')
  assert.deepEqual(mergeStudyBackup(removed, split).chains[0].links, [])
  assert.equal(
    editChain(removed, 'first', { type: 'insert', after: 'a', link: card('z') }, later),
    removed
  )
})

test('old backups load without links and invalid or unsafe chains are rejected', ({ assert }) => {
  const { chains: omitted, ...legacy } = emptyStudy()
  assert.deepEqual(parseStudyBackup(legacy).chains, [])
  const chain = initial().chains[0]
  const custom = (href: string) => ({
    ...card('x'),
    target: { kind: 'Custom', title: 'Test', detail: '', href },
  })
  const data = (links: unknown[]) => ({ ...legacy, chains: [{ ...chain, links }] })
  for (const href of ['https://example.com/a', '/bible', ''])
    assert.deepEqual(parseStudyBackup(data([custom(href)])).chains, data([custom(href)]).chains)
  for (const href of [
    'javascript:alert(1)',
    '//example.com',
    '/\\bad',
    '/\n/bad',
    'data:text/html,test',
  ])
    assert.throws(() => parseStudyBackup(data([custom(href)])))
  assert.throws(() => parseStudyBackup(data([card('x'), card('x')])))
  assert.throws(() => parseStudyBackup({ ...legacy, chains: [chain, chain] }))
  assert.throws(() => parseStudyBackup(data([{ ...card('x'), reflection: 2 }])))
})

test('renaming only changes the chain title, including across backup merges', ({ assert }) => {
  const original = initial()
  const rename = (title: string) => ({ type: 'rename' as const, title })
  const renamed = editChain(original, 'first', rename('  Love  '), later)
  const merged = mergeStudyBackup(original, parseStudyBackup(renamed))
  assert.equal(merged.chains[0].title, 'Love')
  assert.deepEqual(merged.chains[0].links, original.chains[0].links)
  const reset = editChain(merged, 'first', rename(''), later)
  assert.isUndefined(reset.chains[0].title)
  assert.deepEqual(reset.chains[0].links, original.chains[0].links)
  assert.throws(() =>
    parseStudyBackup(editChain(original, 'first', rename('x'.repeat(501)), later))
  )
})

test('chain and card tags survive editing, backup merges and tag management', ({ assert }) => {
  const original = {
    ...initial(),
    tags: [
      { name: 'Grace', color: '#ff0000' },
      { name: 'Love', color: '#00ff00' },
    ],
  }
  let study = editChain(original, 'first', { type: 'rename', title: 'A study' }, later)
  study = editChain(study, 'first', { type: 'tags', tags: ['Grace'] }, later)
  study = editChain(study, 'first', { type: 'tags', linkId: 'c', tags: ['Love'] }, later)
  study = editChain(study, 'first', { type: 'reflect', linkId: 'c', text: 'My thoughts' }, later)
  const split = editChain(study, 'first', { type: 'split', after: 'b', newId: 'second' }, later)
  assert.equal(split.chains[0].title, 'A study')
  assert.isUndefined(split.chains[1].title)
  assert.deepEqual(split.chains[1].tags, ['Grace'])
  const merged = mergeStudyBackup(
    { ...emptyStudy(), tags: [{ name: 'love', color: '#112233' }] },
    parseStudyBackup(split)
  )
  assert.deepEqual(merged.chains[1].links[0].tags, ['love'])
  const renamed = changeStudyTag(merged, 'love', 'Grace', '2026-12-04T00:00:00Z')
  assert.equal(renamed.chains[1].updatedAt, '2026-12-04T00:00:00Z')
  assert.deepEqual(renamed.chains[1].links[0].tags, ['Grace'])
  const cleared = parseStudyBackup(changeStudyTag(renamed, 'Grace', null, later))
  assert.deepEqual(cleared.chains[1].tags, [])
  assert.deepEqual(cleared.chains[1].links[0].tags, [])
  assert.throws(() => parseStudyBackup({ ...study, tags: [] }))
  assert.throws(() =>
    parseStudyBackup(
      editChain(study, 'first', { type: 'tags', linkId: 'a', tags: ['Missing'] }, later)
    )
  )
})
