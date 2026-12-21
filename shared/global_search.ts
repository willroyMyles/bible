export type SearchResult = {
  id: string
  title: string
  detail: string
  href: string
  crossHref?: string
  notebookId?: string
}
export type SearchGroup = {
  label: string
  results: SearchResult[]
  more?: string
  fallback?: boolean
}
export type SearchResponse = { groups: SearchGroup[]; unavailable: string[] }

export const navigation = [
  {
    group: 'Read',
    items: [
      {
        title: 'Dashboard',
        route: 'dashboard',
        href: '/dashboard',
        keywords: 'activity progress reading statistics',
      },
      {
        title: 'Bible',
        route: 'bible.index',
        href: '/bible',
        keywords: 'scripture chapters verses reading',
      },
      {
        title: 'Study Plan',
        route: 'studyPlans.index',
        href: '/study-plans',
        keywords: 'study plans lessons guided courses BibleTalk',
      },
      {
        title: 'Devotionals',
        route: 'devotionals.index',
        href: '/devotionals',
        keywords: 'daily impactus reflections',
      },
    ],
  },
  {
    group: 'Study',
    items: [
      {
        title: 'Study notes',
        route: 'studyNotes.index',
        href: '/study-notes',
        keywords: 'notebook pages annotations sermons questions answers backup export history tags',
      },
      {
        title: 'Concordance',
        route: 'concordance.index',
        href: '/concordance',
        keywords: 'strongs hebrew greek words definitions',
      },
      {
        title: 'Cross References',
        route: 'crossReferences.index',
        href: '/cross-references',
        keywords: 'connections graph related verses',
      },
      {
        title: 'Topics',
        route: 'reference.index',
        href: '/reference',
        keywords: 'topical study passages',
      },
    ],
  },
  {
    group: 'Explore',
    items: [
      {
        title: 'Study atlas',
        route: 'atlas.index',
        href: '/atlas',
        keywords: 'places people events map timeline journeys',
      },
      {
        title: 'Bible timeline',
        route: 'timeline.index',
        href: '/timeline',
        keywords: 'chronological chronology genealogy lifespans reigns dates biblical history',
      },
      {
        title: 'Family tree',
        route: 'familyTree.index',
        href: '/family-tree',
        keywords: 'genealogy ancestors descendants',
      },
      { title: 'Names', route: 'names.index', href: '/names', keywords: 'name meanings people' },
    ],
  },
] as const
export const searchSections: { title: string; href: string; keywords: string }[] = [
  ...navigation.flatMap(({ items }) => [...items]),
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
