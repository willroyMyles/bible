import { loadTranslationData } from '#services/translation_data'
import { isTranslation } from '../../shared/reader_study.js'
import { threadDirection } from '../../shared/reader_threads.js'
import type { HttpContext } from '@adonisjs/core/http'
import { readChapter, readReference } from '#services/bible_reader'
import { passageEntries } from '#services/study_atlas'
import { esvEnabled, esvVerseCounts, fetchEsv } from '#services/esv'
import { readTranslation } from '#services/reader_translations'

export default class BibleController {
  async analysis({ request, response }: HttpContext) {
    const { readPassageAnalysis } = await import('#services/passage_analysis')
    const result = readPassageAnalysis(
      request.input('book'),
      request.input('chapter'),
      request.input('start'),
      request.input('end')
    )
    if (!result) return response.notFound({ message: 'That passage could not be found.' })
    return response.ok(result)
  }

  async index({ request, response, inertia, session }: HttpContext) {
    const selection =
      request.input('reference') !== undefined
        ? readReference(request.input('reference'))
        : readChapter(request.input('book', 'genesis'), request.input('chapter', '1'))
    if (!selection) {
      return response.notFound({ message: 'That Bible book or chapter could not be found.' })
    }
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
    const translation = request.input('translation', session.get('reader.translation', 'kjv'))
    if (translation === 'esv') {
      const { selectedBook, chapter, books, previous, next } = selection
      if (
        (verse === undefined && endVerse !== undefined) ||
        (endVerse !== undefined &&
          (endVerse < (verse ?? 1) || endVerse > esvVerseCounts[selectedBook.id][chapter - 1]))
      )
        return response.notFound({ message: 'That verse range is not valid.' })
      return inertia.render('bible', {
        selectedBook,
        chapter,
        verse,
        endVerse,
        books: books.map((book) => ({ ...book, chapterVerseCounts: esvVerseCounts[book.id] })),
        translation: 'esv',
        translationName: 'English Standard Version',
        esvEnabled: esvEnabled(),
        previous,
        next,
      })
    }
    const chapter = await readTranslation(
      selection.selectedBook.id,
      String(selection.chapter),
      translation
    )
    if (!chapter)
      return response.notFound({ message: 'That Bible translation could not be found.' })
    if (
      (first === undefined && last !== undefined) ||
      (verse !== undefined && !chapter.verseNumbers.includes(verse)) ||
      (endVerse !== undefined &&
        (!chapter.verseNumbers.includes(endVerse) || endVerse < (verse ?? 1)))
    ) {
      if (
        (request.header('x-inertia') || request.header('accept')?.includes('text/html')) &&
        verse &&
        endVerse &&
        endVerse >= verse &&
        endVerse <= selection.verses.length &&
        chapter.translation !== 'kjv'
      ) {
        return inertia.render('bible', {
          ...chapter,
          studyEntries: [],
          unavailable: { verse, endVerse },
        })
      }
      return response.notFound({
        message: 'That verse range is not available in this translation.',
      })
    }
    const threadInput = request.input('threadVerse')
    const threadVerse = threadInput === undefined ? (verse ?? 1) : Number(threadInput)
    const canonicalChapter = readChapter(chapter.selectedBook.id, String(chapter.chapter))!
    if (
      threadInput !== undefined &&
      (typeof threadInput !== 'string' ||
        !/^[1-9]\d*$/.test(threadInput) ||
        threadVerse > canonicalChapter.verses.length)
    )
      return response.notFound({ message: 'That thread verse could not be found.' })
    session.put('reader.translation', chapter.translation)
    return inertia.render('bible', {
      ...chapter,
      esvEnabled: esvEnabled(),
      threads:
        request.input('threads') === undefined ? null : threadDirection(request.input('threads')),
      threadVerse,
      verse:
        verse ??
        (request.input('threads') !== undefined && chapter.verseNumbers.includes(threadVerse)
          ? threadVerse
          : undefined),
      endVerse,
      studyEntries: passageEntries(chapter.selectedBook.id, chapter.chapter),
    })
  }

  async threads({ request, response }: HttpContext) {
    const code = request.input('translation')
    const { readChapterThreads } = await import('#services/bible_cross_references')
    const result = readChapterThreads(
      request.input('book'),
      request.input('chapter'),
      request.input('verse'),
      request.input('direction'),
      request.input('votes'),
      request.input('page'),
      isTranslation(code) && code !== 'kjv' ? await loadTranslationData(code) : undefined
    )
    if (!result) return response.notFound({ message: 'That chapter or verse could not be found.' })
    return response.ok(result)
  }

  async chapter({ request, response }: HttpContext) {
    if (request.input('translation') === 'esv') {
      response.header('Cache-Control', 'private, no-store')
      const selection = readChapter(request.input('book', ''), request.input('chapter', ''))
      const verse = request.input('verse', '1')
      if (
        !selection ||
        typeof verse !== 'string' ||
        !/^[1-9]\d{0,2}$/.test(verse) ||
        Number(verse) > esvVerseCounts[selection.selectedBook.id][selection.chapter - 1]
      )
        return response.notFound({ message: 'That passage could not be found.' })
      const data = await fetchEsv(selection.selectedBook.id, selection.chapter, Number(verse))
      if (!data) return response.status(503).send({ message: 'The ESV is unavailable right now.' })
      return response.ok(data)
    }
    const data = await readTranslation(
      request.input('book'),
      request.input('chapter'),
      request.input('translation', 'kjv')
    )
    if (!data)
      return response.notFound({ message: 'That chapter or translation could not be found.' })
    return response.ok({
      ...data,
      studyEntries: passageEntries(data.selectedBook.id, data.chapter),
    })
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
