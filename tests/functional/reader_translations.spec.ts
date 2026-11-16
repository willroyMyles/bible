import { test } from '@japa/runner'
import env from '#start/env'
import { readTranslation } from '#services/reader_translations'
import { bibleBooks, readChapter } from '#services/bible_reader'
import { translations } from '../../shared/reader_study.js'

test('all bundled translations retain canonical books, chapters, numbered text and version-aware links', async ({
  assert,
}) => {
  for (const translation of translations) {
    for (const book of bibleBooks) {
      for (let chapter = 1; chapter <= book.chapterCount; chapter++) {
        const data = await readTranslation(book.id, String(chapter), translation.code)
        assert.isNotNull(data, `${translation.code} ${book.name} ${chapter}`)
        assert.isAbove(data!.verses.length, 0)
        assert.isTrue(data!.verses.every((v) => typeof v === 'string' && v.length > 0))
        assert.equal(new Set(data!.verseNumbers).size, data!.verseNumbers.length)
        assert.equal(
          data!.books.find((entry) => entry.id === book.id)!.chapterVerseCounts[chapter - 1],
          data!.verseNumbers.length
        )
        assert.equal(data!.translation, translation.code)
        const headings = data!.verseDetails.filter((verse) => verse.heading)
        assert.isAbove(headings.length, 0, `${translation.code} ${book.name} ${chapter} headings`)
        assert.isTrue(headings.every((verse) => data!.paragraphStarts.includes(verse.number)))
        if (translation.code === 'kjv')
          assert.deepEqual(data!.verses, readChapter(book.id, String(chapter))!.verses)
      }
    }
    const ending = await readTranslation('genesis', '50', translation.code)
    assert.include(ending!.next!.href, `translation=${translation.code}`)
    assert.include(ending!.next!.href, 'book=exodus')
  }
  assert.include(
    (await readTranslation('john', '3', 'kjv'))!.verses[15],
    'For God so loved the world'
  )
  assert.equal(
    (await readTranslation('genesis', '1', 'asv'))!.translationName,
    'American Standard Version'
  )
  assert.include((await readTranslation('genesis', '1', 'lsv'))!.copyright, 'CC BY-SA')
  assert.isNull(await readTranslation('genesis', '1', '../secret'))
  const john = await readTranslation('john', '3', 'kjv')
  assert.equal(john!.verseDetails[0].heading, 'Jesus and Nicodemus')
  assert.equal(john!.verseDetails[21].heading, 'John’s Testimony about Jesus')
})

test('imported translations preserve verse gaps and edition-specific Romans numbering', async ({
  assert,
}) => {
  for (const code of ['rv', 'webu', 'wmb', 'wmbbe'] as const) {
    const acts = await readTranslation('acts', '8', code)
    assert.notInclude(acts!.verseNumbers, 37)
    assert.equal(acts!.verseNumbers.at(-1), 40)
    assert.match(acts!.verseDetails.find((verse) => verse.number === 38)!.text, /chariot/)
    assert.include(acts!.copyright, 'thiagobodruk/bible')
    assert.isUndefined(acts!.strongs)
    const romans = await readTranslation('romans', '16', code)
    if (code === 'rv') {
      assert.notInclude(romans!.verseNumbers, 24)
      assert.equal(romans!.verseNumbers.at(-1), 27)
      const mark = await readTranslation('mark', '9', code)
      assert.notInclude(mark!.verseNumbers, 44)
      assert.notInclude(mark!.verseNumbers, 46)
      assert.equal(mark!.verseNumbers.at(-1), 50)
    } else {
      assert.equal(romans!.verseNumbers.at(-1), 24)
      const doxology = await readTranslation('romans', '14', code)
      assert.equal(doxology!.verseNumbers.at(-1), 26)
      assert.match(doxology!.verseDetails.at(-1)!.text, /only wise God/)
    }
  }
})

test('chapter endpoint validates inputs and returns only the requested translation chapter', async ({
  assert,
}) => {
  const base = `http://${env.get('HOST')}:${env.get('PORT')}`
  const response = await fetch(`${base}/bible/chapter?book=john&chapter=3&translation=web`)
  assert.equal(response.status, 200)
  const data = (await response.json()) as { translation: string; chapter: number; verses: string[] }
  assert.equal(data.translation, 'web')
  assert.equal(data.chapter, 3)
  assert.lengthOf(data.verses, 36)
  for (const translation of ['rv', 'webu', 'wmb', 'wmbbe']) {
    const imported = await fetch(
      `${base}/bible/chapter?book=acts&chapter=8&translation=${translation}`
    )
    assert.equal(imported.status, 200)
    const chapter = (await imported.json()) as { translation: string; verseNumbers: number[] }
    assert.equal(chapter.translation, translation)
    assert.notInclude(chapter.verseNumbers, 37)
    assert.include(chapter.verseNumbers, 38)
    const omitted = await fetch(
      `${base}/bible?book=acts&chapter=8&translation=${translation}&verse=37`
    )
    assert.equal(omitted.status, 404)
  }
  for (const query of [
    'book=unknown&chapter=1',
    'book=john&chapter=0',
    'book=john&chapter=99',
    'book=john&chapter=1&translation=invalid',
    'book[]=john&chapter=1',
  ]) {
    const invalid = await fetch(`${base}/bible/chapter?${query}`)
    assert.equal(invalid.status, 404)
  }
  const notePage = await fetch(`${base}/study-notes`)
  assert.equal(notePage.status, 200)
})
