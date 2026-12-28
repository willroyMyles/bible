import type { HttpContext } from '@adonisjs/core/http'
import { browseStrongs, compareWord, strongEntry } from '#services/strongs'
import { bibleBooks, readChapter, readReference } from '#services/bible_reader'
import { bereanChapter } from '#services/berean_words'
import { isTranslation } from '../../shared/reader_study.js'

export default class ConcordanceController {
  async index({ request, response, inertia }: HttpContext) {
    const fields = ['q', 'id', 'language', 'book', 'page', 'passage', 'translation'] as const
    const values = Object.fromEntries(fields.map((key) => [key, request.input(key, '')]))
    if (Object.values(values).some((v) => typeof v !== 'string' || v.length > 200))
      return response.badRequest({
        message: 'Concordance filters must be text of at most 200 characters.',
      })
    const { q, id, language, book, page, passage, translation } = values as Record<
      (typeof fields)[number],
      string
    >
    if (id && !strongEntry(id))
      return response.notFound({ message: 'That Strong’s entry could not be found.' })
    if (
      !['', 'H', 'G'].includes(language) ||
      (book && !bibleBooks.some((b) => b.id === book)) ||
      (page && !/^[1-9]\d{0,6}$/.test(page))
    )
      return response.badRequest({ message: 'That concordance filter is not valid.' })
    return inertia.render(
      'concordance',
      browseStrongs({
        query: q.trim(),
        id,
        language,
        book,
        page: Number(page || 1),
        passage,
        translation: isTranslation(translation) ? translation : 'kjv',
      })
    )
  }

  async chapter({ request, response }: HttpContext) {
    const ref = readChapter(request.input('book', ''), request.input('chapter', ''))
    if (!ref) return response.badRequest({ message: 'Choose a valid book and chapter.' })
    return response.ok({ words: bereanChapter(ref.selectedBook.id, ref.chapter) })
  }

  async verse({ request, response }: HttpContext) {
    const ref = readReference(request.input('reference'))
    if (!ref || ref.verse !== ref.endVerse)
      return response.badRequest({ message: 'Choose one verse for word study.' })
    const words = bereanChapter(ref.selectedBook.id, ref.chapter)[ref.verse - 1]
    return response.ok({ words: words ?? [] })
  }

  async lookup({ request, response }: HttpContext) {
    const ids = request.input('ids', '')
    if (typeof ids !== 'string' || ids.length > 150 || ids.split('|').length > 12)
      return response.badRequest({ message: 'Supply up to twelve Strong’s numbers.' })
    const entries = [...new Set(ids.split('|'))].map(strongEntry)
    if (!entries.length || entries.some((entry) => !entry))
      return response.notFound({ message: 'That Strong’s entry could not be found.' })
    if (entries.length === 1 && entries[0]) {
      return response.ok({ entries: [compareWord(entries[0], request.input('passage'))] })
    }
    return response.ok({ entries })
  }
}
