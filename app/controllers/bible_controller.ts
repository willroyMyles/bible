import type { HttpContext } from '@adonisjs/core/http'
import { readChapter, readReference } from '#services/bible_reader'
import { passageEntries } from '#services/study_atlas'
import { readTranslation } from '#services/reader_translations'

export default class BibleController {
  async index({ request, response, inertia }: HttpContext) {
    const selection =
      request.input('reference') !== undefined
        ? readReference(request.input('reference'))
        : readChapter(request.input('book', 'genesis'), request.input('chapter', '1'))
    if (!selection) {
      return response.notFound({ message: 'That Bible book or chapter could not be found.' })
    }
    const chapter = await readTranslation(
      selection.selectedBook.id,
      String(selection.chapter),
      request.input('translation', 'kjv')
    )
    if (!chapter)
      return response.notFound({ message: 'That Bible translation could not be found.' })
    const first = 'verse' in selection ? selection.verse : request.input('verse')
    const last = 'endVerse' in selection ? selection.endVerse : request.input('endVerse', first)
    if (
      [first, last].some(
        (value) =>
          value !== undefined &&
          !(
            (typeof value === 'string' && /^[1-9]\d*$/.test(value)) ||
            (typeof value === 'number' && Number.isInteger(value) && value > 0)
          )
      )
    ) {
      return response.notFound({ message: 'That verse range is not valid.' })
    }
    const verse = first === undefined ? undefined : Number(first)
    const endVerse = last === undefined ? undefined : Number(last)
    if (
      (first === undefined && last !== undefined) ||
      (verse !== undefined && !chapter.verseNumbers.includes(verse)) ||
      (endVerse !== undefined &&
        (!chapter.verseNumbers.includes(endVerse) || endVerse < (verse ?? 1)))
    )
      return response.notFound({
        message: 'That verse range is not available in this translation.',
      })
    return inertia.render('bible', {
      ...chapter,
      verse,
      endVerse,
      studyEntries: passageEntries(chapter.selectedBook.id, chapter.chapter),
    })
  }

  async chapter({ request, response }: HttpContext) {
    const data = await readTranslation(
      request.input('book'),
      request.input('chapter'),
      request.input('translation', 'kjv')
    )
    if (!data)
      return response.notFound({ message: 'That chapter or translation could not be found.' })
    return response.ok(data)
  }

  async reference({ request, response }: HttpContext) {
    const chapter = readReference(request.input('reference'))
    if (!chapter) {
      return response.notFound({ message: 'That Bible reference could not be found.' })
    }
    return response.ok({
      book: chapter.selectedBook.name,
      chapter: chapter.chapter,
      verses: chapter.verses,
      verse: chapter.verse,
      endVerse: chapter.endVerse,
    })
  }
}
