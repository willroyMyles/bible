import { readFile } from 'node:fs/promises'
import { bibleBooks, chapterVerseCounts, readChapter } from './bible_reader.js'
import { graphEdges } from './bible_cross_references.js'
import { strongsMetrics } from './strongs.js'
import { loadTranslationData } from './translation_data.js'
import {
  atlasEntities,
  atlasEvents,
  atlasJourneys,
  atlasRelationships,
  atlasSources,
} from './study_atlas.js'
import { bibleTopics } from '../data/bible_topics.js'
import { normalizeFamilyTree } from '../../shared/family_tree.js'
import { translations } from '../../shared/reader_study.js'
import {
  wordCount,
  type DashboardLibrary,
  type Metric,
  type MetricGroup,
  type TranslationCoverage,
} from '../../shared/dashboard.js'

const metrics = (values: [string, number | null][]): Metric[] =>
  values.map(([label, value]) => ({ label, value }))
export async function bundledLibrary(): Promise<Pick<DashboardLibrary, 'translations' | 'groups'>> {
  const coverage: TranslationCoverage[] = []
  for (const translation of translations) {
    const counts: Record<string, number[]> = {}
    const exceptions: Record<string, number[]> = {}
    const bookWords: Record<string, number> = {}
    let headings = 0
    let footnotes = 0
    if (translation.code === 'kjv') {
      Object.assign(counts, chapterVerseCounts)
      for (const book of bibleBooks) {
        bookWords[book.id] = 0
        for (let chapter = 1; chapter <= book.chapterCount; chapter++)
          bookWords[book.id] += wordCount(readChapter(book.id, String(chapter))!.verses.join(' '))
      }
    } else {
      const data = await loadTranslationData(translation.code)
      for (const book of data.books) {
        bookWords[book.id] = 0
        counts[book.id] = book.chapters.map((chapter, index) => {
          const numbers = chapter.verses.map((v) => v.number)
          if (numbers.some((n, i) => n !== i + 1)) exceptions[`${book.id}:${index + 1}`] = numbers
          for (const verse of chapter.verses) {
            bookWords[book.id] += wordCount(verse.text)
            headings += verse.heading ? 1 : 0
            footnotes += verse.footnotes?.length ?? 0
          }
          return numbers.length
        })
      }
    }
    coverage.push({
      ...translation,
      counts,
      bookWords,
      exceptions,
      metrics: metrics([
        ['Books', Object.keys(counts).length],
        ['Chapters', Object.values(counts).reduce((n, c) => n + c.length, 0)],
        [
          'Verses',
          Object.values(counts)
            .flat()
            .reduce((n, c) => n + c, 0),
        ],
        ['Text words', Object.values(bookWords).reduce((sum, n) => sum + n, 0)],
        ['Source headings', headings],
        ['Footnotes', footnotes],
      ]),
    })
  }
  const people = normalizeFamilyTree(
    JSON.parse(await readFile(new URL('../../doc:bible/family-tree.json', import.meta.url), 'utf8'))
  )
  const groups: MetricGroup[] = [
    {
      title: 'Scripture library',
      description: 'Counts computed from the bundled text. Verse numbering varies by translation.',
      metrics: metrics([
        ['Available translations', coverage.length],
        ['Bible books', bibleBooks.length],
        ['KJV chapters', Object.values(chapterVerseCounts).reduce((n, c) => n + c.length, 0)],
        [
          'KJV verses',
          Object.values(chapterVerseCounts)
            .flat()
            .reduce((n, c) => n + c, 0),
        ],
        [
          'All translation verses',
          coverage.reduce(
            (n, c) => n + Number(c.metrics.find((m) => m.label === 'Verses')!.value),
            0
          ),
        ],
      ]),
    },
    {
      title: 'Cross references & topics',
      description: 'Bundled connections and editorial topic references, not personal activity.',
      metrics: metrics([
        ['Cross-reference connections', graphEdges.length],
        ['Source verses with connections', new Set(graphEdges.map(([source]) => source)).size],
        ['Topic categories', bibleTopics.length],
        ['Topic passage links', bibleTopics.reduce((n, t) => n + t.refs.length, 0)],
        ['Distinct topic references', new Set(bibleTopics.flatMap((t) => t.refs)).size],
      ]),
    },
    {
      title: 'Original-language library',
      description:
        'Strong’s dictionary and KJV word tagging. An occurrence is one Strong’s entry in one verse.',
      metrics: metrics([
        ['Dictionary entries', strongsMetrics.entries],
        ['Hebrew / Aramaic entries', strongsMetrics.hebrew],
        ['Greek entries', strongsMetrics.greek],
        ['Entries used in KJV', strongsMetrics.used],
        ['Tagged KJV verses', strongsMetrics.verses],
        ['Inline-aligned verses', strongsMetrics.aligned],
        ['Entry / verse occurrences', strongsMetrics.occurrences],
      ]),
    },
    {
      title: 'Study atlas & family tree',
      description:
        'Editorial and Theographic atlas coverage alongside the separate supplied family hierarchy.',
      metrics: metrics([
        ['Atlas entries', atlasEntities.length],
        ['Atlas entry types', new Set(atlasEntities.map((e) => e.kind)).size],
        ['People in atlas', atlasEntities.filter((e) => e.kind === 'person').length],
        ['Places in atlas', atlasEntities.filter((e) => e.kind === 'place').length],
        ['Mapped locations', atlasEntities.filter((e) => e.location?.coordinates).length],
        ['Atlas aliases', atlasEntities.reduce((n, e) => n + e.aliases.length, 0)],
        ['Atlas passage citations', atlasEntities.reduce((n, e) => n + e.references.length, 0)],
        ['Atlas relationships', atlasRelationships.length],
        [
          'Qualified relationships',
          atlasRelationships.filter((r) => r.certainty === 'qualified').length,
        ],
        ['Timeline events', atlasEvents.length],
        ['Narrative events', atlasEvents.filter((e) => e.model === 'narrative').length],
        ['Historical events', atlasEvents.filter((e) => e.model === 'historical').length],
        ['Theographic events', atlasEvents.filter((e) => e.model === 'theographic').length],
        ['Journeys', atlasJourneys.length],
        ['Journey stops', atlasJourneys.reduce((n, j) => n + j.stops.length, 0)],
        ['Atlas sources', atlasSources.length],
        ['Family tree entries', people.length],
        ['Family tree generations', Math.max(...people.map((p) => p.generation)) + 1],
        ['Family tree relationships', people.filter((p) => p.parentId).length],
        [
          'Family tree leaf entries',
          people.filter((p) => !people.some((child) => child.parentId === p.id)).length,
        ],
      ]),
    },
  ]
  return { translations: coverage, groups }
}
