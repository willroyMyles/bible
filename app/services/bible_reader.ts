import { scriptureMatches } from '../../shared/scripture_search.js'
import type { Translation } from '../../shared/reader_study.js'
import { loadTranslationData } from '#services/translation_data'
import { scriptureReader, type BibleBook } from '../../shared/scripture_reader.js'
import { scriptureParts } from '../../shared/scripture_links.js'
import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'

const books: BibleBook[] = JSON.parse(
  await readFile(app.makePath('resources/bible/kjv.json'), 'utf8')
)

export const { bibleBooks, chapterVerseCounts, readChapter, readReference } = scriptureReader(books)

/** A bounded preview of full-text matches; the canonical text stays server-side. */
export async function searchScripture(query: string, code: Translation = 'kjv') {
  if (code === 'kjv') return scriptureMatches(books, query, code, chapterVerseCounts)
  const edition = await loadTranslationData(code)
  return scriptureMatches(edition.books, query, code, chapterVerseCounts)
}

export function validReferences(lines: string[]) {
  const candidates = lines.flatMap((text) => scriptureParts(text).filter((_, i) => i % 2))
  return [...new Set(candidates)].filter((ref) => readReference(ref))
}
