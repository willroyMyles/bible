export type DevotionalTerm = {
  id: number
  kind: 'category' | 'tag'
  name: string
  slug: string
  url: string | null
}

export type DevotionalPreview = {
  id: number
  title: string
  slug: string
  excerpt: string
  publishedDate: string
  authorId: number | null
  author: string | null
  authorUrl: string | null
  sourceUrl: string
  apiUrl: string
  imageUrl: string | null
  imageAlt: string
  scripture: string[]
  theme: string | null
  terms: DevotionalTerm[]
}

export type DevotionalFilters = {
  search: string
  author: string
  category: string
  tag: string
  from: string
  to: string
  sort: 'newest' | 'oldest' | 'title'
}

export type DevotionalPreferences = {
  pageSize: number
  previewLength: number
  showImages: boolean
}

export type DevotionalSettings = DevotionalPreferences & {
  total: number
  sourceTotal: number | null
  lastSyncedAt: string | null
  archiveSyncedAt: string | null
  lastError: string | null
  syncing: boolean
}

export function shorten(text: string, length: number) {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= length) return flat
  const cut = flat.slice(0, length - 1)
  const wordEnd = cut.lastIndexOf(' ')
  return `${cut.slice(0, wordEnd > length * 0.6 ? wordEnd : undefined).trimEnd()}…`
}

export function searchText(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
}

const dateFilter = (value: unknown) => {
  const date = String(value ?? '')
  return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date)
    ? date
    : ''
}
const idFilter = (value: unknown) =>
  /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) > 0
    ? String(value)
    : ''

export function devotionalFilters(input: Record<string, unknown>) {
  const filters: DevotionalFilters = {
    search: String(input.search ?? '')
      .trim()
      .slice(0, 200),
    author: idFilter(input.author),
    category: idFilter(input.category),
    tag: idFilter(input.tag),
    from: dateFilter(input.from),
    to: dateFilter(input.to),
    sort: input.sort === 'oldest' || input.sort === 'title' ? input.sort : 'newest',
  }
  return filters
}
