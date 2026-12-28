import { crossReferenceLink, passagePreview } from '../../shared/scripture_search.js'
import { parsePassageQuery } from '../../shared/passage_query.js'
import db from '@adonisjs/lucid/services/db'
import { bibleBooks, chapterVerseCounts, searchScripture } from '#services/bible_reader'
import { esvVerseCounts } from '#services/esv'
import { readTranslation } from '#services/reader_translations'
import { searchNames } from '#services/bible_names'
import { browseStrongs } from '#services/strongs'
import { findAtlasEntries } from '#services/study_atlas'
import { familyPeople } from '#services/family_tree'
import { studySearch } from '../../shared/study_search.js'
import { isTranslation, passageUrl } from '../../shared/reader_study.js'
import { type SearchResponse, type SearchResult } from '../../shared/global_search.js'

export async function globalSearch(
  query: string,
  translationInput: unknown
): Promise<SearchResponse> {
  const groups: SearchResponse['groups'] = []
  const unavailable: string[] = []
  const add = (label: string, results: SearchResult[], more?: string) => {
    if (results.length) groups.push({ label, results, ...(more ? { more } : {}) })
  }
  const q = encodeURIComponent(query)
  const translation =
    translationInput === 'esv' || isTranslation(translationInput) ? translationInput : 'kjv'
  const counts = translation === 'esv' ? esvVerseCounts : chapterVerseCounts
  const match = parsePassageQuery(query)
  const jumps: SearchResult[] = []
  if (match) {
    const { chapterText, verseText, endText } = match
    for (const book of bibleBooks.filter((b) => match.matches(b.name)).slice(0, 5)) {
      const chapter = Number(chapterText ?? 1)
      const verse = verseText === undefined ? undefined : Number(verseText)
      const end = endText === undefined ? verse : Number(endText)
      if (
        chapter < 1 ||
        chapter > book.chapterCount ||
        (verse !== undefined &&
          (verse < 1 ||
            end! < verse ||
            (translation === 'esv' && end! > counts[book.id][chapter - 1])))
      )
        continue
      let preview: string | undefined
      if (translation !== 'esv') {
        const translated = await readTranslation(book.id, String(chapter), translation)
        if (
          !translated ||
          (verse !== undefined &&
            (!translated.verseNumbers.includes(verse) || !translated.verseNumbers.includes(end!)))
        )
          continue
        preview = passagePreview(translated.verseDetails, verse, end)
      }
      const label = `${book.name} ${chapter}${verse ? `:${verse}${end !== verse ? `–${end}` : ''}` : ''}`
      jumps.push({
        id: `jump-${book.id}`,
        title: label,
        preview,
        detail: `Jump to passage · ${translation.toUpperCase()}`,
        href: passageUrl(book.id, chapter, translation, verse, end),
        crossHref: crossReferenceLink(chapterVerseCounts, book.id, chapter, verse),
      })
    }
  }
  if (jumps.length) groups.unshift({ label: 'Jump to passage', results: jumps })
  const verses = translation === 'esv' ? [] : await searchScripture(query, translation)
  if (verses.length) add('Bible · ' + translation.toUpperCase(), verses)
  else if (translation !== 'kjv' && !jumps.length) {
    const fallback = await searchScripture(query)
    if (fallback.length)
      groups.push({
        label:
          translation === 'esv'
            ? 'Bible · KJV (ESV text search unavailable)'
            : 'Other translations · KJV',
        results: fallback,
        fallback: true,
      })
  }
  studySearch(groups, query, browseStrongs, findAtlasEntries, await familyPeople())
  const pattern = `%${query.replace(/[!%_]/g, '!$&')}%`
  const remote = await Promise.allSettled([
    searchNames(query).select('id', 'name', 'meaning_data', 'hebrew_data').orderBy('name').limit(5),
    db
      .from('devotionals')
      .select('id', 'title', 'excerpt')
      .whereRaw("search_text LIKE ? ESCAPE '!'", [pattern.toLowerCase()])
      .orderBy('published_date', 'desc')
      .limit(5),
  ])
  const [names, devotionals] = remote
  if (names.status === 'fulfilled')
    add(
      'Names',
      names.value.map((n) => ({
        id: String(n.id),
        title: String(n.name),
        detail:
          [n.hebrew_data?.[0]?.spelling, n.hebrew_data?.[0]?.meaning ?? n.meaning_data?.text]
            .filter(Boolean)
            .join(' · ') || 'Name details and references',
        href: `/names/${n.id}`,
      })),
      `/names?search=${q}`
    )
  else unavailable.push('Names')
  if (devotionals.status === 'fulfilled')
    add(
      'Devotionals',
      devotionals.value.map((d) => ({
        id: String(d.id),
        title: String(d.title),
        detail: String(d.excerpt),
        href: `/devotionals?search=${encodeURIComponent(d.title)}`,
      })),
      `/devotionals?search=${q}`
    )
  else unavailable.push('Devotionals')
  return { groups, unavailable }
}
