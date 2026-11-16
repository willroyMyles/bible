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
