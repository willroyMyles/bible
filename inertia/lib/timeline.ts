import { passageLabel } from '../../shared/reader_study.js'
// Sidebar and search shortcuts should stay in the active collection when it
// has its own timeline tab. Preserve the passage or selected family branch.
export function timelineHref(url: string) {
  const { pathname, searchParams } = new URL(url, 'https://bible.local')
  if (pathname === '/bible' || pathname.startsWith('/atlas/')) {
    const params = new URLSearchParams({ view: 'lifespans' })
    const book = searchParams.get('book')
    const chapter = Number(searchParams.get('chapter'))
    const reference =
      searchParams.get('passage') ??
      searchParams.get('reference') ??
      (book && chapter
        ? passageLabel(
            book,
            chapter,
            Number(searchParams.get('verse')) || undefined,
            Number(searchParams.get('endVerse')) || undefined
          )
        : null)
    if (reference) {
      params.set('passage', reference)
      params.set('translation', searchParams.get('translation') ?? 'kjv')
      return '/atlas?' + params
    }
  }
  if (pathname !== '/family-tree' && pathname !== '/atlas') return '/timeline'
  searchParams.set('view', pathname === '/family-tree' ? 'timeline' : 'lifespans')
  return `${pathname}?${searchParams}`
}
