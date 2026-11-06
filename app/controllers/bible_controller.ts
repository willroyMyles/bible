import type { HttpContext } from '@adonisjs/core/http'
import { readChapter, readReference } from '#services/bible_reader'

export default class BibleController {
  async index({ request, response, inertia }: HttpContext) {
    const chapter =
      request.input('reference') !== undefined
        ? readReference(request.input('reference'))
        : readChapter(request.input('book', 'genesis'), request.input('chapter', '1'))
    if (!chapter) {
      return response.notFound({ message: 'That Bible book or chapter could not be found.' })
    }
    return inertia.render('bible', chapter)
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
