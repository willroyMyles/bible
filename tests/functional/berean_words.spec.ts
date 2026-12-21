import { test } from '@japa/runner'
import env from '#start/env'
import { bereanChapter, bereanSpans } from '#services/berean_words'
import { bibleBooks, readChapter } from '#services/bible_reader'
import { strongEntry } from '#services/strongs'
import { loadTranslationData } from '#services/translation_data'
import type { VerseWord } from '../../shared/strongs.js'

test('all Berean records have canonical positions, resolvable IDs and exact English spans', async ({
  assert,
}) => {
  const bsb = await loadTranslationData('bsb')
  let wordCount = 0
  let verseCount = 0
  let aligned = 0
  const ids = new Set<string>()
  for (const book of bibleBooks) {
    const local = bsb.books.find((b) => b.id === book.id)!
    for (let c = 1; c <= book.chapterCount; c++) {
      const chapter = bereanChapter(book.id, c)
      assert.lengthOf(chapter, readChapter(book.id, String(c))!.verses.length)
      verseCount += chapter.length
      for (const words of chapter) {
        wordCount += words.length
        for (const word of words) if (word.id) ids.add(word.id)
      }
      for (const verse of local.chapters[c - 1].verses) {
        const words = chapter[verse.number - 1]
        const links = bereanSpans(verse, words)
        if (!links) continue
        aligned++
        let end = 0
        for (const span of links) {
          const word = words[span.position!]
          if (
            span.start < end ||
            span.end > verse.text.length ||
            span.ids[0] !== word.id ||
            !verse.text.slice(span.start, span.end).trim()
          )
            assert.fail(`Bad link at ${book.name} ${c}:${verse.number}`)
          end = span.end
        }
      }
    }
  }
  for (const id of ids) assert.isNotNull(strongEntry(id), id)
  assert.equal(wordCount, 443625)
  assert.equal(verseCount, 31102)
  assert.equal(aligned, 30172)
})

test('verse lookup preserves the original form, grammar, empty verses and untranslated words', async ({
  assert,
}) => {
  const lookup = (reference: string) =>
    fetch(
      `http://${env.get('HOST')}:${env.get('PORT')}/concordance/verse?reference=${encodeURIComponent(reference)}`
    )
  const words = async (reference: string) => {
    const response = await lookup(reference)
    const data = (await response.json()) as { words: VerseWord[] }
    return data.words
  }
  const psalm = await words('Psalm 23:1')
  const hebrew = psalm.at(-1)!
  assert.equal(hebrew.id, 'H2637')
  assert.equal(hebrew.gloss, 'want')
  assert.match(hebrew.parsing!, /first person/)
  const greek = await words('John 3:16')
  assert.equal(greek.find((w) => w.id === 'G25')?.text, 'ἠγάπησεν')
  assert.isTrue(greek.some((w) => w.gloss === null))
  assert.deepEqual(await words('Acts 8:37'), [])
  for (const ref of ['John 3:16–17', 'unknown', 'Genesis 1:32']) {
    const invalid = await lookup(ref)
    assert.equal(invalid.status, 400)
  }
})

test('comparison excludes the selected passage and preserves exact KJV wording', async ({
  assert,
}) => {
  const base = `http://${env.get('HOST')}:${env.get('PORT')}/concordance/lookup?ids=G25&passage=`
  const res = await fetch(base + encodeURIComponent('John 3:16'))
  const { entries } = (await res.json()) as {
    entries: import('../../shared/strongs.js').StrongSummary[]
  }
  const comparison = entries[0].comparison!
  assert.equal(comparison.reference, 'John 3:19')
  assert.equal(comparison.text.slice(comparison.spans[0].start, comparison.spans[0].end), 'loved')
  assert.deepEqual(strongEntry('G26')?.originIds, ['G25'])
  assert.notInclude(entries[0].originIds ?? [], 'G5689')
})
