import { test } from '@japa/runner'
import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { bibleBooks, readChapter, readReference } from '#services/bible_reader'

test('Bible text contains the complete KJV and navigation crosses book boundaries', ({
  assert,
}) => {
  assert.lengthOf(bibleBooks, 66)
  assert.equal(
    bibleBooks.reduce((total, book) => total + book.chapterCount, 0),
    1189
  )
  let verseCount = 0
  for (const book of bibleBooks) {
    for (let chapter = 1; chapter <= book.chapterCount; chapter++) {
      const page = readChapter(book.id, String(chapter))!
      assert.isAbove(page.verses.length, 0)
      assert.isTrue(page.verses.every((verse) => typeof verse === 'string' && verse.length > 0))
      verseCount += page.verses.length
    }
  }
  assert.equal(verseCount, 31102)
  assert.isNull(readChapter()!.previous)
  assert.equal(readChapter('genesis', '50')!.next?.label, 'Exodus 1')
  assert.equal(readChapter('exodus', '1')!.previous?.label, 'Genesis 50')
  assert.isNull(readChapter('revelation', '22')!.next)
  assert.include(readChapter('john', '3')!.verses[15], 'For God so loved the world')
})

test('Name references resolve numbered books, multiword books, ranges, and reject missing verses', async ({
  assert,
}) => {
  assert.equal(readReference('1 Samuel 3:10')?.selectedBook.id, '1-samuel')
  assert.equal(readReference('Song of Solomon 2:1')?.verse, 1)
  assert.equal(readReference('Psalm 23:1–3')?.endVerse, 3)
  for (const reference of [
    'Unknown 1:1',
    'Genesis 51:1',
    'Genesis 1:32',
    'John 3:0',
    'John 3:4-2',
    'John 3:2-99',
    ['John 3:16'],
    undefined,
  ]) {
    assert.isNull(readReference(reference))
  }
  const baseUrl = `http://${env.get('HOST')}:${env.get('PORT')}`
  const response = await fetch(`${baseUrl}/bible/reference?reference=Exodus%204%3A14`)
  assert.equal(response.status, 200)
  const data = (await response.json()) as {
    book: string
    chapter: number
    verse: number
    verses: string[]
  }
  assert.equal(data.book, 'Exodus')
  assert.equal(data.chapter, 4)
  assert.equal(data.verse, 14)
  assert.lengthOf(data.verses, 31)
  assert.include(data.verses[13], 'Aaron')
  const missing = await fetch(`${baseUrl}/bible/reference?reference=Exodus%204%3A99`)
  assert.equal(missing.status, 404)
})

test('Bible route serves the selected chapter and rejects invalid references', async ({
  assert,
}) => {
  const baseUrl = `http://${env.get('HOST')}:${env.get('PORT')}`
  const headers = {
    'X-Inertia': 'true',
    'X-Inertia-Version': String(app.config.get('inertia.assetsVersion') ?? '1'),
    'Accept': 'application/json',
  }
  const response = await fetch(`${baseUrl}/bible?book=psalms&chapter=23`, { headers })
  assert.equal(response.status, 200)
  const page = (await response.json()) as {
    component: string
    props: { chapter: number; verses: string[] }
  }
  assert.equal(page.component, 'bible')
  assert.equal(page.props.chapter, 23)
  assert.lengthOf(page.props.verses, 6)
  assert.equal(page.props.verses[0], 'The LORD is my shepherd; I shall not want.')
  for (const query of [
    'book=unknown',
    'chapter=0',
    'chapter=-1',
    'chapter=1.5',
    'chapter=51',
    'chapter=abc',
    'book[]=genesis',
    'chapter[]=1',
  ]) {
    const invalid = await fetch(`${baseUrl}/bible?${query}`, { headers })
    assert.equal(invalid.status, 404)
  }
})
