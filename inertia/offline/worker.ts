/// <reference lib="webworker" />
// Keep this partial static so cached pages can use it without running Edge.
import { numberingOverrides } from '../../shared/offline.js'
import launchHead from '../../resources/views/launch_head.edge?raw'
import {
  bundleFiles,
  requiredBundle,
  selectedBundles,
  offlinePrefix,
  loadOfflineFile,
  atlasPath,
  articlesPath,
  preferencesPath,
  libraryPath,
  type OfflineLibrary,
  type OfflinePlans,
  offlineManifest,
  offlineStart,
  type OfflineConfig,
  type OfflineCatalog,
  type OfflineEdition,
} from '../../shared/offline.js'
import { isTranslation, type Translation } from '../../shared/reader_study.js'
import { offlineReader } from './reader'
import { scriptureReader } from '../../shared/scripture_reader.js'
import { crossReferences, type Connections } from '../../shared/cross_references.js'
import { passageAnalysis, type Commentary } from '../../shared/analyze_passage.js'
import { topicalReferences } from '../../shared/topics.js'
import type { FamilyPersonDetails } from '../../shared/family_tree.js'

import { concordance, type indexWords } from '../../shared/concordance.js'
import { createAtlas, type AtlasData } from '../../shared/atlas_index.js'
import { studySearch } from '../../shared/study_search.js'
import { bereanSpans } from '../../shared/berean_spans.js'
import type { VerseWord, StrongVerse } from '../../shared/strongs.js'
import { studyPlans, libraryIndex } from './library'
import { resourceCatalog, resourceChapter } from './resources'

const worker = self as unknown as ServiceWorkerGlobalScope & { offlineConfig: OfflineConfig }

const bundles = selectedBundles(new URL(worker.location.href).searchParams.get('bundles'))
const selection = bundles.join(',')
// A change of selection stages a fresh cache, even when the build hasn't changed.
const cache = worker.offlineConfig.cache + '-' + selection

async function install() {
  const files = bundleFiles(worker.offlineConfig, bundles)
  const names = await caches.keys()
  const previousName = names.find((name) => name.startsWith(offlinePrefix) && name !== cache)
  const previous = previousName ? await caches.open(previousName) : undefined
  const sameBuild = previousName?.startsWith(worker.offlineConfig.cache + '-')
  const target = await caches.open(cache)
  try {
    // Limit simultaneous requests, particularly on phones. Never activate an incomplete copy.
    for (let i = 0; i < files.length; i += 4) {
      await Promise.all(
        files.slice(i, i + 4).map(async (path) => {
          const response = await loadOfflineFile(path, await previous?.match(path), {
            expected: worker.offlineConfig.hashes[path],
            sameBuild,
          })
          await target.put(path, response)
        })
      )
      const clients = await worker.clients.matchAll({ includeUncontrolled: true })
      for (const client of clients)
        client.postMessage({
          type: 'bible-download',
          percent: Math.round((Math.min(i + 4, files.length) / (files.length + 1)) * 100),
        })
    }
    // Prepare the anonymous launch document once, before reporting a complete download.
    // The reader restores the last passage on the device after this page opens.
    const start = new URL(offlineStart, worker.location.origin)
    const launch = await fromDownload(new Request(start), start, false)
    await target.put(offlineStart, launch)
    // Carry browser-only additions across app updates.
    for (const path of [articlesPath, preferencesPath]) {
      if (path === articlesPath && !bundles.includes('library')) continue
      const saved = await caches.match(path)
      if (saved) await target.put(path, saved)
    }
    await target.put(
      offlineManifest,
      Response.json([...files, offlineStart], {
        headers: {
          'X-Saved-At': new Date().toISOString(),
          'X-Offline-Bundles': selection,
          'X-Bible-Version': worker.offlineConfig.version,
        },
      })
    )
    await worker.skipWaiting()
  } catch (error) {
    await caches.delete(cache)
    throw error
  }
}

worker.addEventListener('install', (event) => event.waitUntil(install()))
worker.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(offlinePrefix) && name !== cache) await caches.delete(name)
      }
      await worker.clients.claim()
      // A page may have finished checking the previous cache during an automatic update.
      for (const client of await worker.clients.matchAll({ includeUncontrolled: true })) {
        client.postMessage({ type: 'bible-activated' })
      }
    })()
  )
)

async function cached(path: string) {
  return caches.match(path, { cacheName: cache })
}
async function unpack<T>(path: string): Promise<T> {
  const response = await cached(path)
  if (!response?.body) throw new Error('Missing offline data')
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
}

// Hold only the current translation in memory. The browser may stop the worker between visits.
let current: { code: Translation; reader: Promise<ReturnType<typeof offlineReader>> } | undefined
async function reader(code: Translation) {
  if (current?.code !== code) {
    const { editions } = worker.offlineConfig
    current = {
      code,
      reader: Promise.all([catalog(), unpack<OfflineEdition>(editions[code])]).then(
        ([books, edition]) => offlineReader(books, edition, code)
      ),
    }
  }
  return current.reader
}

// Build the larger study indexes only if a tool is opened.
async function canonicalText() {
  const { editions } = worker.offlineConfig
  const { books } = await catalog()
  const kjv = await unpack<OfflineEdition>(editions.kjv)
  return scriptureReader(
    books.map((book) => ({
      ...book,
      chapters: kjv.books
        .find((b) => b.id === book.id)!
        .chapters.map((c) => c.verses.map((v) => v.text)),
    }))
  )
}
const scripture = lazy(canonicalText)
function lazy<T>(load: () => Promise<T>) {
  let promise: Promise<T> | undefined
  return () =>
    (promise ??= load().catch((error) => {
      promise = undefined
      throw error
    }))
}
const catalog = lazy(() => unpack<OfflineCatalog>(worker.offlineConfig.catalog))
const family = lazy(() => unpack<FamilyPersonDetails[]>(worker.offlineConfig.family))
const plans = lazy(() => unpack<OfflinePlans>(worker.offlineConfig.plans))
const commentary = lazy(() => unpack<Commentary>(worker.offlineConfig.commentary))
const atlas = lazy(async () => {
  const data = await unpack<AtlasData & { profiles: Record<string, unknown> }>(atlasPath)
  return { ...createAtlas(data, await scripture()), profiles: data.profiles }
})
const dictionary = lazy(async () =>
  concordance(
    await unpack<ReturnType<typeof indexWords>>(worker.offlineConfig.concordance),
    await scripture()
  )
)
const wordPack = lazy(async () => {
  const response = await cached(worker.offlineConfig.words)
  if (!response) throw new Error('Missing word study data')
  return response.blob()
})
async function words(
  key: string
): Promise<{ words: VerseWord[][]; tags: Record<number, StrongVerse>; positions: number[][] }> {
  const [book, pack] = await Promise.all([catalog(), wordPack()])
  const block = pack.slice(...book.ranges[key])
  return new Response(block.stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
let libraryData: Promise<ReturnType<typeof libraryIndex>> | undefined
function library() {
  return (libraryData ??= unpack<OfflineLibrary>(libraryPath).then(libraryIndex))
}
worker.addEventListener('message', (event) => {
  if (event.data?.type === 'library-updated') libraryData = undefined
})

async function search(query: string, bible: ReturnType<typeof offlineReader>) {
  const result = bible.search(query)
  if (!result.groups.length) {
    const kjv = await reader('kjv')
    const fallback = kjv.search(query).groups.find((g) => g.label === 'Bible · KJV')
    if (fallback)
      result.groups.push({ ...fallback, label: 'Other translations · KJV', fallback: true })
  }
  const [index, map, people, books] = await Promise.all([
    bundles.includes('words') ? dictionary() : undefined,
    bundles.includes('atlas') ? atlas() : undefined,
    family(),
    bundles.includes('library') ? library() : undefined,
  ])
  studySearch(result.groups, query, index?.browseStrongs, map?.findAtlasEntries, people)
  result.groups = result.groups.filter((group) => {
    if (group.label === 'Go to tab') {
      group.results = group.results.filter((item) => {
        const bundle = requiredBundle(item.href)
        return !bundle || bundles.includes(bundle)
      })
    }
    if (!bundles.includes('references')) {
      for (const item of group.results) delete item.crossHref
    }
    return group.results.length > 0
  })
  if (!books) return result
  const names = books.searchNames(query).slice(0, 5)
  const q = encodeURIComponent(query)
  if (!books.dashboard.namesAvailable) result.unavailable.push('Names')
  if (names.length)
    result.groups.push({
      label: 'Names',
      more: '/names?search=' + q,
      results: names.map((n) => ({
        id: String(n.id),
        title: n.name,
        href: '/names/' + n.id,
        detail:
          [n.hebrew[0]?.spelling, n.hebrew[0]?.meaning ?? n.meaning?.text]
            .filter(Boolean)
            .join(' · ') || 'Name details and references',
      })),
    })
  const previews = books.searchDevotionals(query)
  if (previews.length)
    result.groups.push({
      label: 'Devotionals',
      more: '/devotionals?search=' + q,
      results: previews.map((d) => ({
        id: String(d.id),
        title: d.title,
        detail: d.excerpt,
        href: '/devotionals?search=' + encodeURIComponent(d.title),
      })),
    })
  return result
}
let graph: ReturnType<typeof crossReferences> | undefined
let analyze: ReturnType<typeof passageAnalysis> | undefined
let topics: ReturnType<typeof topicalReferences> | undefined

function renderPage(
  request: Request,
  url: URL,
  offline: boolean,
  component: string,
  props: object
) {
  const data = {
    component,
    url: url.pathname + url.search,
    version: request.headers.get('x-inertia-version'),
    props: { account: null, errors: {}, offline, offlineBundles: bundles, ...props },
    flash: {},
    clearHistory: false,
    encryptHistory: false,
  }
  if (request.headers.has('x-inertia'))
    return Response.json(data, { headers: { 'X-Inertia': 'true' } })
  const { script, styles } = worker.offlineConfig
  // Never replay a signed-in document. Escape even the original query string in the JSON script.
  const payload = JSON.stringify(data).replaceAll('<', '\\u003c')
  return new Response(
    `<!doctype html><html lang="en" data-bible-version="${worker.offlineConfig.version}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${launchHead}
    <link rel="apple-touch-icon" sizes="180x180" href="${worker.offlineConfig.appleTouchIcon}" />
    <title data-inertia>Bible</title>
    ${styles.map((href) => `<link rel="stylesheet" href="${href}">`).join('')}
    <script type="module" src="${script}"></script></head>
    <body><script data-page="app" type="application/json">${payload}</script><div id="app"></div>
    <div class="app-launch" role="status" aria-label="Loading Bible"></div></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )
}

async function fromDownload(request: Request, url: URL, offline: boolean) {
  function page(component: string, props: object = {}) {
    return renderPage(request, url, offline, component, props)
  }
  // A tab from a previous build (or the Vite dev server) cannot import the saved page chunks.
  // Ask Inertia to start from the downloaded app before it renders the destination.
  if (
    request.headers.has('x-inertia') &&
    request.headers.get('x-bible-entry') !== worker.offlineConfig.script
  ) {
    return new Response(null, { status: 409, headers: { 'X-Inertia-Location': url.href } })
  }
  const path = url.pathname
  if (path === '/') {
    if (offline) return Response.redirect(new URL('/bible', url))
    const { books, translations } = await catalog()
    const { counts } = translations.find((t) => t.code === 'kjv')!
    return page('home', {
      numbering: numberingOverrides(translations),
      books: books.map((book) => ({ ...book, chapterVerseCounts: counts[book.id] })),
    })
  }
  if (path === '/downloads') return page('downloads')
  if (path === '/links') return page('links')
  if (path === '/study-notes') return page('study_notes')
  const params = url.searchParams
  const value = (key: string) => params.get(key) ?? undefined
  const missing = () =>
    Response.json({ message: 'This item is not in the download.' }, { status: 404 })
  const unavailable = () => (offline ? page('offline') : missing())
  const required = requiredBundle(path)
  if (required && !bundles.includes(required)) {
    return request.mode === 'navigate' || request.headers.has('x-inertia')
      ? unavailable()
      : missing()
  }
  if (path === '/timeline') return page('timeline')
  if (
    ['/dashboard', '/names', '/settings', '/devotionals'].includes(path) ||
    path.startsWith('/names/')
  ) {
    const books = await library()
    if (path === '/dashboard') return page('dashboard', { library: books.dashboard })
    if (!offline && path.startsWith('/names') && !books.dashboard.namesAvailable) return missing()
    if (path === '/names') return page('names', books.namePage(params))
    if (path.startsWith('/names/')) {
      const record = books.names.find((n) => path === '/names/' + n.id)
      return record ? page('name_entry', { record }) : unavailable()
    }
    const prefs = await cached(preferencesPath)
    const settings = { ...books.settings, ...(prefs ? await prefs.json() : {}) }
    if (path === '/settings') return page('settings', { settings })
    return page(
      'devotionals',
      books.devotionalPage(params, await scripture(), settings.pageSize, settings.previewLength)
    )
  }
  if (path === '/study-plans' || path.startsWith('/study-plans/')) {
    const props = studyPlans(await plans(), path, await scripture())
    if (!offline && props.error) return missing()
    return page('study_plans', props)
  }
  if (path === '/atlas' || path.startsWith('/atlas/')) {
    const map = await atlas()
    const context = map.atlasContext(value('passage'), value('translation'))
    if (path === '/atlas') return page('atlas', map.atlasIndex(value, context))
    if (path === '/atlas/map/passage') {
      const passage = map.mapPassage(value('ref'), value('translation'))
      return passage ? Response.json(passage) : missing()
    }
    if (path.startsWith('/atlas/map/place/')) {
      const id = path.slice('/atlas/map/place/'.length)
      return Object.hasOwn(map.profiles, id) ? Response.json(map.profiles[id]) : missing()
    }
    const entry = map.atlasEntities.find((e) => '/atlas/' + encodeURIComponent(e.id) === path)
    if (entry) return page('atlas_entry', map.atlasDetail(entry, context))
  }
  if (path === '/concordance/chapter') {
    const kjv = await scripture()
    const ref = kjv.readChapter(params.get('book'), params.get('chapter'))
    if (!ref) return missing()
    const chapter = await words(ref.selectedBook.id + ':' + ref.chapter)
    return Response.json({ words: chapter.words })
  }
  if (path === '/concordance/verse') {
    const kjv = await scripture()
    const ref = kjv.readReference(value('reference'))
    if (!ref || ref.verse !== ref.endVerse) return missing()
    const chapter = await words(ref.selectedBook.id + ':' + ref.chapter)
    return Response.json({ words: chapter.words[ref.verse - 1] ?? [] })
  }
  if (path === '/concordance' || path === '/concordance/lookup') {
    const index = await dictionary()
    const passage = value('passage') ?? ''
    if (path.endsWith('/lookup')) {
      const ids = [...new Set(value('ids')?.split('|'))]
      if (!ids.length || ids.length > 12) return missing()
      const entries = ids.map(index.strongEntry)
      if (entries.some((e) => !e)) return missing()
      const kjv = await scripture()
      const ref = kjv.readReference(passage)
      if (entries.length === 1 && ref) {
        const { tags } = await words(ref.selectedBook.id + ':' + ref.chapter)
        entries[0] = index.compareWord(entries[0]!, passage, tags)
      }
      return Response.json({ entries })
    }
    const code = value('translation')
    return page(
      'concordance',
      index.browseStrongs({
        query: value('q')?.trim().slice(0, 200) ?? '',
        id: value('id') ?? '',
        book: value('book') ?? '',
        language: value('language') ?? '',
        page: Math.trunc(Number(value('page'))) || 1,
        passage,
        translation: isTranslation(code) ? code : 'kjv',
      })
    )
  }
  if (path === '/bible/resources/catalog') {
    const resources = resourceCatalog(value('kind'), bundles)
    return !offline && !resources.sources.length ? missing() : Response.json(resources)
  }
  if (path === '/bible/resources/chapter') {
    const kind = value('kind')
    const code = value('source')?.toLowerCase()
    if (
      (kind === 'translation' && (!isTranslation(code) || !bundles.includes(code))) ||
      (kind === 'commentary' && (code !== 'henry' || !bundles.includes('references'))) ||
      (kind === 'interlinear' && !bundles.includes('words'))
    )
      return missing()
    const chapter = await resourceChapter(params, reader, words, commentary)
    return chapter ? Response.json(chapter) : missing()
  }
  if (path === '/family-tree') {
    const people = await family()
    const person = (key: string) => people.find((p) => p.id === value(key))?.id
    return page('family_tree', {
      people,
      person: person('person') ?? people[0].id,
      root: person('root') ?? null,
      search: value('search')?.slice(0, 100) ?? '',
      view: ['graph', 'timeline'].includes(value('view') ?? '') ? value('view') : 'fan',
    })
  }
  if (
    path === '/reference' ||
    path === '/bible/analysis' ||
    path === '/bible/threads' ||
    path === '/cross-references' ||
    path.startsWith('/cross-references/')
  ) {
    const text = await scripture()
    if (path === '/reference') {
      topics ??= topicalReferences(text.readReference)
      return page('reference', topics(value('category'), value('search'), value('testament')))
    }
    const book = value('book')
    const chapter = value('chapter')
    const verse = value('verse')
    const number = value('page')
    if (path === '/bible/analysis') {
      const map = bundles.includes('atlas') ? await atlas() : undefined
      analyze ??= passageAnalysis(text.readChapter, await commentary(), map?.passageEntries)
      const analysis = analyze(book, chapter, value('start'), value('end'))
      return Response.json(analysis, { status: analysis ? 200 : 404 })
    }
    graph ??= crossReferences(text, await unpack<Connections>(worker.offlineConfig.connections))
    if (path === '/bible/threads') {
      const code = value('translation')
      if (!offline && code && (!isTranslation(code) || !bundles.includes(code))) return missing()
      const translation =
        isTranslation(code) && bundles.includes(code) && code !== 'kjv'
          ? await reader(code)
          : undefined
      const threads = graph.readChapterThreads(
        book,
        chapter,
        verse,
        value('direction'),
        value('votes'),
        number,
        translation?.edition
      )
      return Response.json(threads, { status: threads ? 200 : 404 })
    }
    if (path === '/cross-references/graph-data') return Response.json(graph.graphEdges)
    if (path === '/cross-references/book-references')
      return Response.json(
        graph.browseBookReferences(
          verse,
          book,
          chapter,
          value('target'),
          number,
          value('direction'),
          value('votes')
        )
      )
    if (value('view') === 'graph')
      return page(
        'reference_graph',
        graph.browseReferenceGraph(verse, book, number, chapter, value('direction'), value('votes'))
      )
    return page('cross_references', graph.browseReferenceList(Object.fromEntries(params)))
  }
  if (['/bible', '/bible/chapter', '/bible/reference', '/search'].includes(path)) {
    const requested = path === '/bible/reference' ? 'kjv' : (params.get('translation') ?? 'kjv')
    if (requested === 'esv' && path === '/bible/chapter')
      return Response.json({ message: 'The ESV is unavailable right now.' }, { status: 503 })
    if (!isTranslation(requested) && requested !== 'esv') return unavailable()
    const code = requested !== 'esv' && bundles.includes(requested) ? requested : 'kjv'
    if ((!offline || path === '/bible/chapter') && code !== requested) return missing()
    const bible = await reader(code)
    if (path === '/search')
      return Response.json(await search((params.get('q') ?? '').slice(0, 200), bible))
    const chapter = bible.read(params)
    if (chapter && path !== '/bible/reference') {
      const book = chapter.selectedBook.id
      const data =
        bundles.includes('words') && (code === 'kjv' || code === 'bsb')
          ? await words(book + ':' + chapter.chapter)
          : null
      const map = bundles.includes('atlas') ? await atlas() : undefined
      const props = {
        ...chapter,
        offlineFallback: code !== requested ? requested : undefined,
        studyEntries: map?.passageEntries(book, chapter.chapter) ?? [],
        strongs: code === 'kjv' ? data?.tags : undefined,
        bereanSpans:
          code === 'bsb' && data
            ? Object.fromEntries(
                chapter.verseDetails.map((v) => [
                  v.number,
                  bereanSpans(v, data?.words[v.number - 1] ?? []),
                ])
              )
            : undefined,
      }
      return path === '/bible' ? page('bible', props) : Response.json(props)
    }
    if (path !== '/bible') {
      if (!chapter) return Response.json({ message: 'Passage unavailable' }, { status: 404 })

      const { selectedBook, verses, verse, endVerse } = chapter
      return Response.json({
        book: selectedBook.name,
        chapter: chapter.chapter,
        verses,
        verse,
        endVerse,
      })
    }
  }
  return unavailable()
}

async function respond(request: Request, url: URL) {
  const { pathname, searchParams } = url
  const launch = pathname === offlineStart && !url.search && request.mode === 'navigate'
  const online = worker.navigator.onLine
  const live =
    pathname === '/settings' ||
    request.headers.has('X-Bible-Online') ||
    (pathname.startsWith('/bible/resources/') && searchParams.get('online') === '1')

  // Use the download even over Wi-Fi. Only substitute KJV or show "Unavailable offline"
  // when disconnected or after a failed network attempt.
  try {
    if (launch) {
      const start = await cached(offlineStart)
      if (start) return start
    }
    if (!online) return await fromDownload(request, url, true)
    // An unregistered worker may still control a tab after the download was removed.
    if (!live && (await caches.has(cache))) {
      const local = await fromDownload(request, url, false)
      if (local.ok) return local
    }
  } catch (error) {
    // A browser may evict individual files from an otherwise complete download.
    if (!online) throw error
  }
  try {
    const response = await fetch(request)
    if (![502, 503, 504].includes(response.status)) return response
  } catch {
    // Wi-Fi can remain connected even when the server is unreachable.
  }
  return fromDownload(request, url, true)
}

worker.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== worker.location.origin) return
  if (url.pathname === offlineStart && !url.search && request.headers.has('X-Bible-Offline-Test')) {
    event.respondWith(cached(offlineStart).then((start) => start ?? Response.error()))
    return
  }
  if (
    !bundles.includes('atlas') &&
    url.pathname.startsWith('/atlas-3d') &&
    request.mode === 'navigate'
  ) {
    event.respondWith(respond(request, url))
    return
  }
  if (url.pathname === '/atlas-3d' || url.pathname === '/atlas-3d/') {
    if (url.pathname === '/atlas-3d') {
      url.pathname += '/'
      event.respondWith(Response.redirect(url))
      return
    }
    url.pathname += 'index.html'
  }
  if (worker.offlineConfig.hashes[url.pathname]) {
    event.respondWith(cached(url.pathname).then((result) => result ?? fetch(request)))
    return
  }
  if (
    request.mode !== 'navigate' &&
    !request.headers.has('x-inertia') &&
    !url.pathname.startsWith('/atlas/map/') &&
    ![
      '/concordance/lookup',
      '/concordance/chapter',
      '/concordance/verse',
      '/bible/resources/chapter',
      '/bible/resources/catalog',
      '/search',
      '/bible/chapter',
      '/bible/reference',
      '/bible/analysis',
      '/bible/threads',
      '/cross-references/book-references',
      '/cross-references/graph-data',
    ].includes(url.pathname)
  )
    return
  event.respondWith(respond(request, url))
})
