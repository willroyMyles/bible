import { test } from '@japa/runner'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import { readPassageAnalysis } from '#services/passage_analysis'
import { analysisBooks } from '../../app/data/analysis_books.js'
import { bibleBooks, readChapter } from '#services/bible_reader'

test('analysis covers every canonical chapter and verse with honest source ranges', ({
  assert,
}) => {
  const source = JSON.parse(
    gunzipSync(readFileSync(app.makePath('resources/bible/analysis/commentary.json.gz'))).toString()
  )
  assert.sameMembers(
    Object.keys(analysisBooks),
    bibleBooks.map((b) => b.id)
  )
  let covered = 0
  let chapterCount = 0
  for (const book of bibleBooks) {
    const context = analysisBooks[book.id]
    for (const field of ['writer', 'audience', 'when', 'where', 'why'] as const)
      assert.isNotEmpty(context[field])
    assert.isNotEmpty(context.references)
    for (let chapter = 1; chapter <= book.chapterCount; chapter++) {
      chapterCount++
      const length = readChapter(book.id, String(chapter))!.verses.length
      const notes = source[book.id][chapter].notes as {
        start: number
        end: number
        paragraphs: string[]
      }[]
      assert.isNotEmpty(notes)
      for (const note of notes) {
        assert.isAtLeast(note.start, 1)
        assert.isAtMost(note.end, length)
        assert.isAtMost(note.start, note.end)
        assert.isNotEmpty(note.paragraphs)
        assert.notMatch(note.paragraphs.join(' '), /<\/?(?:script|div|p|scripRef)\b/)
      }
      for (let verse = 1; verse <= length; verse++) {
        const editorial = book.id === 'matthew' && chapter === 13 && verse >= 36 && verse <= 43
        assert.isTrue(
          editorial || notes.some((n) => n.start <= verse && n.end >= verse),
          `${book.id} ${chapter}:${verse}`
        )
        covered++
      }
    }
  }
  assert.equal(chapterCount, 1189)
  assert.equal(covered, 31102)
})

test('passage notes change by range, preserve source attribution, and identify uncertainty', ({
  assert,
}) => {
  const nicodemus = readPassageAnalysis('john', '3', '1', '21')!
  const baptist = readPassageAnalysis('john', '3', '22', '36')!
  assert.include(nicodemus.notes[0].paragraphs.join(' '), 'Nicodemus')
  assert.include(nicodemus.setting!.when, 'night')
  assert.include(baptist.setting!.where, 'Aenon')
  assert.notDeepEqual(nicodemus.notes, baptist.notes)
  assert.equal(nicodemus.notes[0].sourceEnd, 8)
  assert.equal(nicodemus.notes[0].end, 21)
  assert.include(nicodemus.notes[0].sourceUrl, 'ccel.org')
  const hebrews = readPassageAnalysis('hebrews', '1', '1', '4')!
  assert.include(hebrews.bookContext.writer, 'Anonymous')
  assert.include(hebrews.bookContext.where, 'uncertain')
  const missing = readPassageAnalysis('matthew', '13', '36', '43')!
  assert.lengthOf(missing.notes, 1)
  assert.equal(missing.notes[0].source, 'editorial')
  assert.include(missing.notes[0].paragraphs[0], 'disciples ask')
  const spanning = readPassageAnalysis('matthew', '13', '31', '44')!
  assert.deepEqual(
    spanning.notes.map((n) => n.start),
    [31, 36, 44]
  )
})

test('invalid and noncanonical analysis requests are rejected', ({ assert }) => {
  for (const args of [
    ['unknown', '1', '1', '1'],
    ['john', '22', '1', '1'],
    ['john', '3', '0', '2'],
    ['john', '3', '20', '10'],
    ['john', '3', '1', '37'],
    ['john', '3', '1.5', '2'],
    ['john', '3', ['1'], '2'],
    ['john', '3', '1', undefined],
    ['john', '03', '1', '2'],
  ])
    assert.isNull(readPassageAnalysis(...(args as [unknown, unknown, unknown, unknown])))
})
