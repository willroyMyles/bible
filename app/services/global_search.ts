import db from '@adonisjs/lucid/services/db'
import { bibleBooks, chapterVerseCounts, searchScripture } from '#services/bible_reader'
import { readTranslation } from '#services/reader_translations'
import { browseStrongs } from '#services/strongs'
import { findAtlasEntries } from '#services/study_atlas'
import { familyPeople } from '#services/family_tree'
import { bibleTopics } from '../data/bible_topics.js'
import { isTranslation, passageUrl } from '../../shared/reader_study.js'
import {
  matchesSearch,
  searchSections,
  type SearchResponse,
  type SearchResult,
} from '../../shared/global_search.js'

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
  const translation = isTranslation(translationInput) ? translationInput : 'kjv'
  const match = query.match(
    /^([1-3]?\s*[a-z][a-z\s-]*?)(?:\s*(\d+)(?:\s*:\s*(\d+)(?:[-–](\d+))?)?)?$/i
  )
  const jumps: SearchResult[] = []
  if (match) {
    const normalize = (value: string) => value.toLowerCase().replace(/[\s-]/g, '')
    const [, name, chapterText, verseText, endText] = match
    for (const book of bibleBooks
      .filter((b) => normalize(b.name).startsWith(normalize(name)))
      .slice(0, 5)) {
      const chapter = Number(chapterText ?? 1)
      const verse = verseText === undefined ? undefined : Number(verseText)
      const end = endText === undefined ? verse : Number(endText)
      if (
        chapter < 1 ||
        chapter > book.chapterCount ||
        (verse !== undefined &&
          (verse < 1 || end! < verse || end! > chapterVerseCounts[book.id][chapter - 1]))
      )
        continue
      const translated = await readTranslation(book.id, String(chapter), translation)
      if (
        !translated ||
        (verse !== undefined &&
          (!translated.verseNumbers.includes(verse) || !translated.verseNumbers.includes(end!)))
      )
        continue
      const label = `${book.name} ${chapter}${verse ? `:${verse}${end !== verse ? `–${end}` : ''}` : ''}`
      jumps.push({
        id: `jump-${book.id}`,
        title: label,
        detail: `Jump to passage · ${translation.toUpperCase()}`,
        href: passageUrl(book.id, chapter, translation, verse, end),
      })
      if (verse)
        add('Cross References', [
          {
            id: `cross-${book.id}`,
            title: label,
            detail: 'Explore connected passages',
            href: `/cross-references?verse=${book.id}:${chapter}:${verse}`,
          },
        ])
    }
  }
  if (jumps.length) groups.unshift({ label: 'Jump to passage', results: jumps })
  add(
    'Go to tab',
    searchSections
      .filter((s) => matchesSearch(`${s.title} ${s.keywords}`, query))
      .map((s) => ({ id: s.href, title: s.title, detail: s.keywords, href: s.href }))
  )
  const verses = searchScripture(query)
  add(
    'Bible · KJV',
    verses.map((v) => ({
      id: v.label,
      title: v.label,
      detail: v.text,
      href: passageUrl(v.book, v.chapter, 'kjv', v.verse),
    }))
  )
  if (!groups.some((g) => g.label === 'Cross References'))
    add(
      'Cross References',
      verses.slice(0, 3).map((v) => ({
        id: `cross-${v.label}`,
        title: v.label,
        detail: v.text,
        href: `/cross-references?verse=${v.book}:${v.chapter}:${v.verse}`,
      }))
    )
  const strongs = browseStrongs({ query, id: '', language: '', book: '', page: 1, passage: '' })
  add(
    'Concordance',
    strongs.entries.slice(0, 4).map((e) => ({
      id: e.id,
      title: `${e.id} · ${e.lemma} (${e.transliteration})`,
      detail: e.definition,
      href: `/concordance?id=${e.id}`,
    })),
    `/concordance?q=${q}`
  )
  add(
    'Topics',
    bibleTopics
      .filter((t) => matchesSearch(`${t.name} ${t.description} ${t.keywords}`, query))
      .slice(0, 4)
      .map((t) => ({
        id: t.id,
        title: t.name,
        detail: t.description,
        href: `/reference?category=${t.id}`,
      })),
    `/reference?search=${q}`
  )
  add(
    'Study atlas',
    findAtlasEntries(query, '', null)
      .slice(0, 5)
      .map((e) => ({
        id: e.id,
        title: e.name,
        detail: e.summary,
        href: `/atlas/${encodeURIComponent(e.id)}`,
      })),
    `/atlas?search=${q}`
  )
  const people = await familyPeople()
  add(
    'Family tree',
    people
      .filter((p) =>
        matchesSearch(`${p.name} ${p.detail} ${p.nameMeanings.map((m) => m.text).join(' ')}`, query)
      )
      .slice(0, 4)
      .map((p) => ({
        id: p.id,
        title: p.name,
        detail: p.detail || `Generation ${p.generation + 1}`,
        href: `/family-tree?person=${encodeURIComponent(p.id)}`,
      }))
  )
  const pattern = `%${query.replace(/[!%_]/g, '!$&')}%`
  const remote = await Promise.allSettled([
    db
      .connection('names')
      .from('bible_names')
      .select('id', 'name', 'meaning_data')
      .where((details) =>
        details
          .whereRaw("source_data::text ILIKE ? ESCAPE '!'", [pattern])
          .orWhereRaw("meaning_data->>'text' ILIKE ? ESCAPE '!'", [pattern])
      )
      .orderBy('name')
      .limit(5),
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
        detail: n.meaning_data?.text ?? 'Name details and references',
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
