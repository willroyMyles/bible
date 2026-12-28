import { translations, type Translation } from './reader_study.js'
import type { TranslationCoverage } from './dashboard.js'

export const offlinePrefix = 'bible-offline-'
export const offlineManifest = '/offline-manifest'
export const offlineWorker = '/offline-worker.js'
export const offlineStart = '/bible'
export type OfflineConfig = {
  version: string
  appleTouchIcon: string
  cache: string
  script: string
  styles: string[]
  files: string[]
  editions: Record<Translation, string>
  catalog: string
  connections: string
  commentary: string
  family: string
  words: string
  concordance: string
  plans: string
  hashes: Record<string, string>
}

export type OfflineEdition = {
  copyright: string
  books: {
    id: string
    chapters: {
      verses: { number: number; text: string; heading?: string; footnotes?: string[] }[]
      paragraphs: number[]
    }[]
  }[]
}

export type OfflineCatalog = {
  books: { id: string; name: string; testament: string; chapterCount: number }[]
  translations: TranslationCoverage[]
  ranges: Record<string, [number, number]>
}

// Send only the differences from KJV to the home page.
export function numberingOverrides(editions: TranslationCoverage[]) {
  const base = editions.find((e) => e.code === 'kjv')!.counts
  const changes: Record<string, Record<string, number[]>> = {}
  for (const { code, counts, exceptions } of editions) {
    const overrides = (changes[code] = { ...exceptions })
    for (const [book, chapters] of Object.entries(counts))
      chapters.forEach((count, i) => {
        if (count !== base[book]?.[i])
          overrides[book + ':' + (i + 1)] ??= Array.from({ length: count }, (_, j) => j + 1)
      })
  }
  return changes
}

export const libraryPath = '/offline/library'
export const atlasPath = '/offline/atlas'
export type OfflineLibrary = {
  dashboard: import('./dashboard.js').DashboardLibrary
  names: {
    id: number
    name: string
    sourceKey: string
    data: Record<string, unknown>
    hebrew: import('./hebrew_names.js').HebrewName[]
    meaning: { text: string; sources: string[] } | null
  }[]
  translation: string | null
  settings: import('./devotionals.js').DevotionalSettings
  devotionals: import('./devotionals.js').DevotionalPreview[]
}
export type OfflinePlans = {
  plans: import('./study_plans.js').StudyPlan[]
  lessons: import('./study_plans.js').StudyLesson[]
}

async function verifyOfflineFile(
  response: Response,
  expected = response.headers.get('X-Offline-Hash')
) {
  if (!response.ok || !expected || !/^(?:[0-9a-f]{20}|[0-9a-f]{64})$/.test(expected))
    throw new Error('Missing offline file')
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
  const hash = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
  if (!hash.startsWith(expected)) throw new Error('Incomplete offline file')
}

export async function loadOfflineFile(
  path: string,
  saved: Response | undefined,
  { expected, sameBuild }: { expected?: string; sameBuild?: boolean } = {}
) {
  let etag: string | undefined
  if (saved) {
    try {
      await verifyOfflineFile(saved, expected)
      if (expected || sameBuild) return saved
      // Atlas and library data can change independently of the build. Older
      // downloads already carry the digest, even if they predate ETags.
      etag = '"' + saved.headers.get('X-Offline-Hash') + '"'
    } catch {
      // A changed static file or damaged copy needs an unconditional download.
    }
  }
  const response = await fetch(path, {
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    headers: etag ? { 'If-None-Match': etag } : undefined,
  })
  if (saved && etag && response.status === 304 && response.headers.get('ETag') === etag)
    return saved
  await verifyOfflineFile(response, expected)
  return response
}

export const articlesPath = '/offline/articles'
export const preferencesPath = '/offline/preferences'

// Keep the selection in the registration URL so automatic updates install the same bundles.
export const studyBundles = ['references', 'words', 'atlas', 'plans', 'library'] as const
export type OfflineBundle = Translation | (typeof studyBundles)[number]
export const allBundles: OfflineBundle[] = [...translations.map((t) => t.code), ...studyBundles]

export function selectedBundles(selection: string | null) {
  // Registrations and manifests made before bundle selection included every pack.
  if (selection === null) return allBundles
  const requested = new Set(selection.split(','))
  return allBundles.filter((id) => id === 'kjv' || requested.has(id))
}

export function bundleFiles(config: OfflineConfig, bundles: OfflineBundle[]) {
  const packs = new Map<string, OfflineBundle>([
    [config.words, 'words'],
    [config.concordance, 'words'],
    [config.connections, 'references'],
    [config.commentary, 'references'],
    [config.plans, 'plans'],
    [atlasPath, 'atlas'],
    [libraryPath, 'library'],
  ])
  for (const { code } of translations) packs.set(config.editions[code], code)
  return config.files.filter((path) => {
    const bundle = path.startsWith('/atlas-3d/') ? 'atlas' : packs.get(path)
    return !bundle || bundles.includes(bundle)
  })
}

export function requiredBundle(path: string): OfflineBundle | undefined {
  switch (path.split('?')[0].split('/')[1]) {
    case 'atlas':
    case 'atlas-3d':
      return 'atlas'
    case 'study-plans':
      return 'plans'
    case 'names':
    case 'dashboard':
    case 'settings':
    case 'devotionals':
      return 'library'
    case 'concordance':
      return 'words'
    case 'cross-references':
      return 'references'
  }
  if (path === '/bible/analysis' || path === '/bible/threads') return 'references'
}
