/// <reference lib="webworker" />
import {
  offlinePrefix,
  offlineManifest,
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

const worker = self as unknown as ServiceWorkerGlobalScope & { offlineConfig: OfflineConfig }

async function install() {
  const { files, cache } = worker.offlineConfig
  const target = await caches.open(cache)
  try {
    // Limit simultaneous requests, particularly on phones. Never activate an incomplete copy.
    for (let i = 0; i < files.length; i += 4) {
      await Promise.all(
        files.slice(i, i + 4).map(async (path) => {
          const previous = path.startsWith('/assets/') && (await caches.match(path))
          const response =
            previous || (await fetch(path, { credentials: 'omit', redirect: 'error' }))
          if (!response.ok || response.headers.get('content-type')?.includes('text/html'))
            throw new Error(path)
          if (path.endsWith('.bin')) {
            const digest = await crypto.subtle.digest(
              'SHA-256',
              await response.clone().arrayBuffer()
            )
            const hash = Array.from(new Uint8Array(digest).slice(0, 10), (n) =>
              n.toString(16).padStart(2, '0')
            ).join('')
            if (!path.endsWith('-' + hash + '.bin')) throw new Error('Incomplete Bible download')
          }
          await target.put(path, response)
        })
      )
      const clients = await worker.clients.matchAll({ includeUncontrolled: true })
      for (const client of clients)
        client.postMessage({
          type: 'bible-download',
          percent: Math.round((Math.min(i + 4, files.length) / files.length) * 100),
        })
    }
    await target.put(
      offlineManifest,
      Response.json(files, { headers: { 'X-Saved-At': new Date().toISOString() } })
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
        if (name.startsWith(offlinePrefix) && name !== worker.offlineConfig.cache)
          await caches.delete(name)
      }
      await worker.clients.claim()
    })()
  )
)

async function cached(path: string) {
  return caches.match(path, { cacheName: worker.offlineConfig.cache })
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
    const { catalog, editions } = worker.offlineConfig
    current = {
      code,
      reader: Promise.all([
        unpack<OfflineCatalog>(catalog),
        unpack<OfflineEdition>(editions[code]),
      ]).then(([books, edition]) => offlineReader(books, edition, code)),
    }
  }
  return current.reader
}

// Build the larger study indexes only if a tool is opened.
async function canonicalText() {
  const { catalog, editions } = worker.offlineConfig
  const { books } = await unpack<OfflineCatalog>(catalog)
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
let canonical: ReturnType<typeof canonicalText> | undefined
let graph: ReturnType<typeof crossReferences> | undefined
let analyze: ReturnType<typeof passageAnalysis> | undefined
let topics: ReturnType<typeof topicalReferences> | undefined

function page(request: Request, url: URL, component: string, props: object = {}) {
  const data = {
    component,
    url: url.pathname + url.search,
    version: request.headers.get('x-inertia-version'),
    props: { account: null, errors: {}, offline: true, ...props },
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
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title data-inertia>Bible</title>
    ${styles.map((href) => `<link rel="stylesheet" href="${href}">`).join('')}
    <script type="module" src="${script}"></script></head>
    <body><script data-page="app" type="application/json">${payload}</script><div id="app"></div></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  )
}

async function offline(request: Request, url: URL) {
  // A tab from a previous build (or the Vite dev server) cannot import the saved page chunks.
  // Ask Inertia to start from the downloaded app before it renders the destination.
  if (
    request.headers.has('x-inertia') &&
    request.headers.get('x-bible-entry') !== worker.offlineConfig.script
  ) {
    return new Response(null, { status: 409, headers: { 'X-Inertia-Location': url.href } })
  }
  const path = url.pathname
  if (path === '/') return Response.redirect(new URL('/bible', url))
  if (path === '/downloads') return page(request, url, 'downloads')
  if (path === '/study-notes') return page(request, url, 'study_notes')
  if (path === '/dashboard') {
    const { translations } = await unpack<OfflineCatalog>(worker.offlineConfig.catalog)
    return page(request, url, 'dashboard', {
      library: { translations, groups: [], namesUpdatedAt: null, namesAvailable: false },
    })
  }
  const params = url.searchParams
  const value = (key: string) => params.get(key) ?? undefined
  if (path === '/family-tree') {
    const people = await unpack<FamilyPersonDetails[]>(worker.offlineConfig.family)
    const person = (key: string) => people.find((p) => p.id === value(key))?.id
    return page(request, url, 'family_tree', {
      people,
      person: person('person') ?? people[0].id,
      root: person('root') ?? null,
      search: value('search')?.slice(0, 100) ?? '',
      view: value('view') === 'graph' ? 'graph' : 'fan',
    })
  }
  if (
    path === '/reference' ||
    path === '/bible/analysis' ||
    path === '/bible/threads' ||
    path === '/cross-references' ||
    path.startsWith('/cross-references/')
  ) {
    const text = await (canonical ??= canonicalText())
    if (path === '/reference') {
      topics ??= topicalReferences(text.readReference)
      return page(
        request,
        url,
        'reference',
        topics(value('category'), value('search'), value('testament'))
      )
    }
    const book = value('book')
    const chapter = value('chapter')
    const verse = value('verse')
    const number = value('page')
    if (path === '/bible/analysis') {
      analyze ??= passageAnalysis(
        text.readChapter,
        await unpack<Commentary>(worker.offlineConfig.commentary)
      )
      const analysis = analyze(book, chapter, value('start'), value('end'))
      return Response.json(analysis, { status: analysis ? 200 : 404 })
    }
    graph ??= crossReferences(text, await unpack<Connections>(worker.offlineConfig.connections))
    if (path === '/bible/threads') {
      const code = value('translation')
      const translation = isTranslation(code) && code !== 'kjv' ? await reader(code) : undefined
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
        request,
        url,
        'reference_graph',
        graph.browseReferenceGraph(verse, book, number, chapter, value('direction'), value('votes'))
      )
    return page(request, url, 'cross_references', {
      ...graph.browseCrossReferences(verse, value('testament'), number),
      ...graph.browseReferenceSelection(verse, book, chapter),
    })
  }
  if (['/bible', '/bible/chapter', '/bible/reference', '/search'].includes(path)) {
    const code = params.get('translation') ?? 'kjv'
    if (code === 'esv' && path === '/bible/chapter')
      return Response.json({ message: 'The ESV is unavailable right now.' }, { status: 503 })
    if (!isTranslation(code)) return page(request, url, 'offline')
    const bible = await reader(path === '/bible/reference' ? 'kjv' : code)
    if (path === '/search')
      return Response.json(bible.search((params.get('q') ?? '').slice(0, 200)))
    const chapter = bible.read(params)
    if (path === '/bible' && chapter) return page(request, url, 'bible', chapter)
    if (path !== '/bible') {
      if (!chapter) return Response.json({ message: 'Passage unavailable' }, { status: 404 })
      if (path === '/bible/chapter') return Response.json(chapter)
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
  return page(request, url, 'offline')
}

worker.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== worker.location.origin) return
  if (worker.offlineConfig.files.includes(url.pathname)) {
    event.respondWith(cached(url.pathname).then((result) => result ?? fetch(request)))
    return
  }
  if (
    request.mode !== 'navigate' &&
    !request.headers.has('x-inertia') &&
    ![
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
  event.respondWith(
    fetch(request).then(
      (response) => ([502, 503, 504].includes(response.status) ? offline(request, url) : response),
      () => offline(request, url)
    )
  )
})
