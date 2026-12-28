import type { OfflineLibrary, OfflinePlans } from '../../shared/offline.js'
import { devotionalFilters, searchText, shorten } from '../../shared/devotionals.js'
import type { ScriptureReader } from '../../shared/scripture_reader.js'
import { scriptureParts } from '../../shared/scripture_links.js'

function pageNumber(input: string | null, last: number) {
  const n = Number(input)
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, last) : 1
}
function references(lines: string[], text: ScriptureReader) {
  const candidates = lines.flatMap((line) => scriptureParts(line).filter((_, i) => i % 2))
  return [...new Set(candidates)].filter((ref) => text.readReference(ref))
}

export function libraryIndex(data: OfflineLibrary) {
  const { dashboard, settings, names, translation, devotionals } = data
  const authors = new Map<number, string>()
  const terms = new Map<string, { id: number; name: string; kind: string }>()
  const previews = devotionals.map((d) => {
    if (d.authorId && d.author) authors.set(d.authorId, d.author)
    for (const t of d.terms)
      terms.set(t.kind + ':' + t.id, { id: t.id, name: t.name, kind: t.kind })
    return {
      d,
      text: searchText(
        [d.title, d.excerpt, d.author, d.theme, ...d.scripture, ...d.terms.map((t) => t.name)]
          .filter(Boolean)
          .join(' ')
      ),
    }
  })
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)
  const marks = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g
  const indexed = names.map((n) => ({
    n,
    details: JSON.stringify(n.data).toLowerCase(),
    forms: n.hebrew
      .flatMap((h) => [
        h.spelling.replace(marks, ''),
        h.transliteration ?? '',
        h.transliteration?.replaceAll('.', '') ?? '',
      ])
      .map((s) => s.toLowerCase()),
    meanings: [n.meaning?.text, ...n.hebrew.map((h) => h.meaning)].join(' ').toLowerCase(),
  }))
  function searchNames(search: string, exact = false) {
    if (!search) return names
    const term = search.toLowerCase()
    const preferred = !exact && term === 'issac' ? 'isaac' : term
    const plain = term.replace(marks, '') || term
    return indexed
      .filter(
        ({ n, details, forms, meanings }) =>
          n.name.toLowerCase() === preferred ||
          (exact
            ? forms.includes(plain)
            : details.includes(term) ||
              meanings.includes(term) ||
              forms.some((f) => f.includes(plain)))
      )
      .map((row) => row.n)
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase() === preferred) - Number(a.name.toLowerCase() === preferred)
      )
  }
  function namePage(params: URLSearchParams) {
    const search = (params.get('search') ?? '').trim().slice(0, 200)
    const exact = params.get('match') === 'exact'
    const matches = searchNames(search, exact)
    const lastPage = Math.max(1, Math.ceil(matches.length / 50))
    const page = pageNumber(params.get('page'), lastPage)
    return {
      names: matches.slice((page - 1) * 50, page * 50),
      total: names.length,
      filteredTotal: matches.length,
      page,
      lastPage,
      search,
      exact,
      importedAt: dashboard.namesUpdatedAt,
      databaseError: !dashboard.namesAvailable,
      translation,
    }
  }
  function devotionalPage(
    params: URLSearchParams,
    reader: ScriptureReader,
    pageSize = settings.pageSize,
    previewLength = settings.previewLength
  ) {
    const filters = devotionalFilters(Object.fromEntries(params))
    const words = searchText(filters.search).split(/\s+/).filter(Boolean)
    const matches = previews
      .filter(
        ({ d, text }) =>
          words.every((w) => text.includes(w)) &&
          (!filters.author || d.authorId === Number(filters.author)) &&
          (!filters.from || d.publishedDate >= filters.from) &&
          (!filters.to || d.publishedDate <= filters.to) &&
          (['category', 'tag'] as const).every(
            (kind) =>
              !filters[kind] ||
              d.terms.some((t) => t.kind === kind && t.id === Number(filters[kind]))
          )
      )
      .map((row) => row.d)
    if (filters.sort !== 'newest') {
      const field = filters.sort === 'title' ? 'title' : 'publishedDate'
      matches.sort((a, b) => (a[field] === b[field] ? a.id - b.id : a[field] < b[field] ? -1 : 1))
    }
    const lastPage = Math.max(1, Math.ceil(matches.length / pageSize))
    const page = pageNumber(params.get('page'), lastPage)
    const items = matches
      .slice((page - 1) * pageSize, page * pageSize)
      .map((d) => ({ ...d, excerpt: shorten(d.excerpt, previewLength) }))
    return {
      devotionals: items,
      filters,
      authors: [...authors].map(([id, name]) => ({ id, name })).sort(byName),
      terms: [...terms.values()].sort(byName),
      total: matches.length,
      libraryTotal: devotionals.length,
      lastSyncedAt: settings.lastSyncedAt,
      syncing: false,
      page,
      lastPage,
      pageSize,
      references: references(
        items.flatMap((d) => d.scripture),
        reader
      ),
    }
  }
  return {
    dashboard,
    settings,
    names,
    namePage,
    devotionalPage,
    searchNames,
    searchDevotionals: (query: string) =>
      previews
        .filter((row) => row.text.includes(searchText(query)))
        .slice(0, 5)
        .map((row) => row.d),
  }
}

export function studyPlans(data: OfflinePlans, path: string, reader: ScriptureReader) {
  const [, , planSlug, lessonSlug] = path.split('/')
  const plans = data.plans.map(({ slug, title, level }) => ({ slug, title, level }))
  const scopes = Object.fromEntries(
    data.plans.map(({ slug, series }) => [
      slug,
      {
        seriesCount: series.length,
        lessonCount: series.reduce((n, s) => n + s.lessons.length, 0),
        firstSeries: series.length
          ? { title: series[0].title, lessonCount: series[0].lessons.length }
          : null,
      },
    ])
  )
  const plan = data.plans.find((p) => p.slug === planSlug) ?? null
  const lesson = plan?.series.some((s) => s.lessons.some((l) => l.slug === lessonSlug))
    ? (data.lessons.find((l) => l.slug === lessonSlug) ?? null)
    : null
  const error =
    planSlug && !plan
      ? 'This plan is not in the download.'
      : lessonSlug && !lesson
        ? 'This lesson is not in the download.'
        : null
  return {
    plans,
    scopes,
    plan,
    lesson,
    error,
    references: lesson
      ? references([lesson.scripture, ...lesson.paragraphs, ...lesson.questions], reader)
      : [],
  }
}
