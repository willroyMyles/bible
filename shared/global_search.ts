export type SearchResult = {
  id: string
  title: string
  detail: string
  preview?: string
  href: string
  crossHref?: string
  openInNotebook?: boolean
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
        title: 'Study Plans',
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
        title: 'Notebook',
        route: 'studyNotes.index',
        href: '/study-notes',
        keywords:
          'study notes notebook annotations sermons questions answers backup export history tags',
      },
      {
        title: 'Links',
        route: 'links.index',
        href: '/links',
        keywords: 'link chains connections questions notes annotations passages',
      },
      {
        title: 'Cross-references',
        route: 'crossReferences.index',
        href: '/cross-references',
        keywords: 'cross references threads connections graph related verses',
      },
      {
        title: 'Word Study',
        route: 'concordance.index',
        href: '/concordance',
        keywords: 'concordance interlinear strongs hebrew greek words definitions',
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
        title: 'Atlas',
        route: 'atlas.index',
        href: '/atlas',
        keywords: 'study atlas places people events map timeline journeys',
      },
      {
        title: 'People & Names',
        route: 'names.index',
        href: '/names',
        keywords: 'name meanings people',
      },
      {
        title: 'Family Tree',
        route: 'familyTree.index',
        href: '/family-tree',
        keywords: 'genealogy ancestors descendants',
      },
      {
        title: 'Timeline',
        route: 'timeline.index',
        href: '/timeline',
        keywords:
          'bible timeline chronological chronology genealogy lifespans reigns dates biblical history',
      },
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
