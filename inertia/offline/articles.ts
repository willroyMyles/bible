import { articlesPath, libraryPath, type OfflineLibrary } from '../../shared/offline.js'

type Articles = Record<string, string[]>
export async function savedArticles(cache: Cache): Promise<Articles> {
  const file = await cache.match(articlesPath)
  return file ? file.json() : {}
}

// Parse into an inert template. Only plain strings ever reach storage or the reader.
function paragraphs(html: string) {
  const template = document.createElement('template')
  template.innerHTML = html
  for (const node of template.content.querySelectorAll('script,style,iframe,noscript,template'))
    node.remove()
  for (const node of template.content.querySelectorAll('br,p,li,h1,h2,h3,h4,h5,blockquote,div'))
    node.after('\n')
  return (template.content.textContent ?? '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export async function downloadArticles(
  cache: Cache,
  signal: AbortSignal,
  progress: (count: number) => void
) {
  const file = await cache.match(libraryPath)
  if (!file?.body) throw new Error('Missing library')
  const library: OfflineLibrary = await new Response(
    file.body.pipeThrough(new DecompressionStream('gzip'))
  ).json()
  const articles = await savedArticles(cache)
  const current = new Set(library.devotionals.map((d) => d.sourceUrl))
  for (const link of Object.keys(articles)) if (!current.has(link)) delete articles[link]
  const pending = library.devotionals.filter((d) => !articles[d.sourceUrl])
  let count = library.devotionals.length - pending.length
  async function checkpoint() {
    // Checkpoint completed batches. Resuming requests only missing posts.
    signal.throwIfAborted()
    await cache.put(
      articlesPath,
      Response.json(articles, { headers: { 'X-Article-Count': String(count) } })
    )
    progress(count)
  }
  // Save the initial count too, so even a failed first request can resume after reload.
  await checkpoint()
  for (let i = 0; i < pending.length; i += 100) {
    const batch = new Map(
      pending.slice(i, i + 100).map((d) => [Number(d.apiUrl.split('/').at(-1)), d.sourceUrl])
    )
    const url =
      'https://www.impactus.org/wp-json/wp/v2/posts?categories=191&per_page=100&include=' +
      [...batch.keys()].join(',') +
      '&_fields=id,link,content'
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    })
    if (!response.ok) throw new Error('Impactus unavailable')
    const posts = await response.json()
    if (!Array.isArray(posts) || posts.length > batch.size) throw new Error('Invalid article list')
    for (const post of posts) {
      const link = batch.get(post.id)
      if (
        !link ||
        link !== post.link ||
        articles[link] ||
        post.content?.protected !== false ||
        typeof post.content.rendered !== 'string'
      )
        continue
      const lines = paragraphs(post.content.rendered)
      if (!lines.length) continue
      articles[link] = lines
      count++
    }
    await checkpoint()
  }
  return count === library.devotionals.length
}
