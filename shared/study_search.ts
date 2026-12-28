import { bibleTopics } from '../app/data/bible_topics.js'
import {
  matchesSearch,
  searchSections,
  type SearchResponse,
  type SearchResult,
} from './global_search.js'
import type { FamilyPersonDetails } from './family_tree.js'
import type { concordance } from './concordance.js'
import type { createAtlas } from './atlas_index.js'

export function studySearch(
  groups: SearchResponse['groups'],
  query: string,
  browseStrongs: ReturnType<typeof concordance>['browseStrongs'] | undefined,
  findAtlasEntries: ReturnType<typeof createAtlas>['findAtlasEntries'] | undefined,
  people: FamilyPersonDetails[]
) {
  const q = encodeURIComponent(query)
  const jump = groups[0]?.label === 'Jump to passage'
  const add = (label: string, results: SearchResult[], more?: string) => {
    if (results.length) groups.push({ label, results, ...(more ? { more } : {}) })
  }
  const tabs = searchSections.filter((s) => matchesSearch(s.title + ' ' + s.keywords, query))
  if (tabs.length)
    groups.splice(jump ? 1 : 0, 0, {
      label: 'Go to tab',
      results: tabs.map((s) => ({ id: s.href, title: s.title, detail: s.keywords, href: s.href })),
    })
  const strongs = browseStrongs?.({ query, id: '', language: '', book: '', page: 1, passage: '' })
  if (strongs)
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
  const exactTopic = bibleTopics.find((t) => t.name.toLowerCase() === query.trim().toLowerCase())
  if (exactTopic)
    groups.splice(jump ? 1 : 0, 0, {
      label: 'Matching topic',
      results: [
        {
          id: exactTopic.id,
          title: exactTopic.name,
          detail: exactTopic.description,
          href: '/reference?category=' + exactTopic.id,
        },
      ],
    })
  add(
    'Topics',
    bibleTopics
      .filter(
        (t) => t !== exactTopic && matchesSearch(`${t.name} ${t.description} ${t.keywords}`, query)
      )
      .slice(0, 4)
      .map((t) => ({
        id: t.id,
        title: t.name,
        detail: t.description,
        href: `/reference?category=${t.id}`,
      })),
    `/reference?search=${q}`
  )
  if (findAtlasEntries)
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
}
