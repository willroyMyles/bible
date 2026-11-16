export type SearchResult = {
  id: string
  title: string
  detail: string
  href: string
  notebookId?: string
}
export type SearchGroup = { label: string; results: SearchResult[]; more?: string }
export type SearchResponse = { groups: SearchGroup[]; unavailable: string[] }

export const searchSections = [
  { title: 'Dashboard', href: '/dashboard', keywords: 'activity progress reading statistics' },
  { title: 'Bible', href: '/bible', keywords: 'scripture chapters verses reading' },
  {
    title: 'Concordance',
    href: '/concordance',
    keywords: 'strongs hebrew greek words definitions',
  },
  {
    title: 'Study notes',
    href: '/study-notes',
    keywords: 'annotations sermons questions answers backup export history tags',
  },
  { title: 'Topics', href: '/reference', keywords: 'topical study passages' },
  {
    title: 'Cross References',
    href: '/cross-references',
    keywords: 'connections graph related verses',
  },
  { title: 'Study atlas', href: '/atlas', keywords: 'places people events map timeline journeys' },
  { title: 'Family tree', href: '/family-tree', keywords: 'genealogy ancestors descendants' },
  { title: 'Names', href: '/names', keywords: 'name meanings people' },
  { title: 'Devotionals', href: '/devotionals', keywords: 'daily impactus reflections' },
  { title: 'Settings', href: '/settings', keywords: 'preferences import display sync' },
]
export const matchesSearch = (text: string, query: string) => {
  const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const haystack = fold(text)
  return fold(query)
    .trim()
    .split(/\s+/)
    .every((word) => haystack.includes(word))
}
