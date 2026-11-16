import { Parser } from 'htmlparser2'
import type { DevotionalTerm } from '../../shared/devotionals.js'

export const IMPACTUS_API = 'https://www.impactus.org/wp-json/wp/v2'
export const IMPACTUS_CATEGORY = 191

type ObjectValue = Record<string, any>
function object(value: unknown): ObjectValue {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

// Decode entities with an HTML parser, never render upstream HTML in the app.
export function plainText(html: unknown): string {
  if (typeof html !== 'string') return ''
  let output = ''
  let hidden = 0
  const ignored = new Set(['script', 'style', 'iframe', 'noscript', 'template'])
  const blocks = new Set(['p', 'div', 'br', 'li', 'h1', 'h2', 'h3', 'h4', 'blockquote'])
  const parser = new Parser(
    {
      onopentag(name) {
        if (ignored.has(name)) hidden++
        if (!hidden && blocks.has(name)) output += '\n'
      },
      ontext(text) {
        if (!hidden) output += text
      },
      onclosetag(name) {
        if (ignored.has(name)) hidden = Math.max(0, hidden - 1)
        if (!hidden && blocks.has(name)) output += '\n'
      },
    },
    { decodeEntities: true }
  )
  parser.write(html)
  parser.end()
  return output
    .replace(/[\t \u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

export function safeSourceUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
    if (!['www.impactus.org', 'impactus.org'].includes(url.hostname)) return null
    return url.href
  } catch {
    return null
  }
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

function date(value: unknown, label: string) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(`${value}Z`))
  ) {
    throw new Error(`Impactus returned an invalid ${label}.`)
  }
  return value
}

export function parseImpactusPost(value: unknown) {
  const post = object(value)
  const title = plainText(object(post.title).rendered).replace(/\s+/g, ' ')
  const sourceUrl = safeSourceUrl(post.link)
  if (
    !Number.isSafeInteger(post.id) ||
    post.id < 1 ||
    !title ||
    !sourceUrl ||
    typeof post.slug !== 'string' ||
    !post.slug
  ) {
    throw new Error('Impactus returned a post without a valid identity, title, or source link.')
  }
  if (
    post.status !== 'publish' ||
    post.type !== 'post' ||
    object(post.content).protected ||
    !Array.isArray(post.categories) ||
    !post.categories.includes(IMPACTUS_CATEGORY)
  ) {
    throw new Error(`Impactus post ${post.id} is not a public daily devotional.`)
  }
  const published = date(post.date, 'publication date')
  const publishedAt = `${date(post.date_gmt, 'UTC publication date')}Z`
  const modifiedAt = `${date(post.modified_gmt, 'modification date')}Z`
  const embedded = object(post._embedded)
  const author = Array.isArray(embedded.author) ? object(embedded.author[0]) : {}
  const media = Array.isArray(embedded['wp:featuredmedia'])
    ? object(embedded['wp:featuredmedia'][0])
    : {}
  const terms: DevotionalTerm[] = []
  const embeddedTerms = Array.isArray(embedded['wp:term']) ? embedded['wp:term'].flat() : []
  for (const kind of ['category', 'tag'] as const) {
    const ids = kind === 'category' ? post.categories : post.tags
    if (!Array.isArray(ids))
      throw new Error(`Impactus post ${post.id} has invalid taxonomy metadata.`)
    for (const id of new Set(ids)) {
      if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid taxonomy identity.')
      const term = embeddedTerms.find((entry: unknown) => {
        const item = object(entry)
        return item.id === id && item.taxonomy === (kind === 'category' ? 'category' : 'post_tag')
      })
      // A missing embed must not silently erase searchable category/tag names.
      if (!term || !plainText(term.name))
        throw new Error(
          `Impactus post ${post.id} is missing ${kind} details. Please retry the import.`
        )
      terms.push({
        id,
        kind,
        name: plainText(term.name),
        slug: String(term.slug ?? ''),
        url: safeSourceUrl(term.link),
      })
    }
  }
  if (post.author && (author.id !== post.author || !plainText(author.name))) {
    throw new Error(`Impactus post ${post.id} is missing author details. Please retry the import.`)
  }
  const lines = plainText(object(post.content).rendered).split('\n').filter(Boolean)
  const scripture = lines
    .filter((line) => /^(Bible (?:Passage|Verse)|Scripture Reading)\s*:/i.test(line))
    .map((line) => line.trim())
  const theme =
    lines
      .find((line) => /^Theme(?: of the Week)?\s*:/i.test(line))
      ?.replace(/^Theme(?: of the Week)?\s*:\s*/i, '') ?? null
  const excerpt = shorten(
    plainText(object(post.excerpt).rendered) ||
      lines
        .filter(
          (line) =>
            !/^(Bible (?:Passage|Verse)|Scripture Reading|Theme(?: of the Week)?|Prayer|Reflection)\s*:/i.test(
              line
            )
        )
        .join(' '),
    600
  )
  const authorName = plainText(author.name) || null
  const imageUrl =
    safeSourceUrl(object(object(media.media_details).sizes).medium_large?.source_url) ||
    safeSourceUrl(media.source_url)
  return {
    source: 'impactus',
    source_id: post.id as number,
    title,
    slug: post.slug as string,
    excerpt,
    published_date: published.slice(0, 10),
    published_at: publishedAt,
    modified_at: modifiedAt,
    author_id:
      Number.isSafeInteger(post.author) && post.author > 0 ? (post.author as number) : null,
    author: authorName,
    author_url: safeSourceUrl(author.link),
    source_url: sourceUrl,
    api_url: `${IMPACTUS_API}/posts/${post.id}`,
    image_url: imageUrl,
    image_alt: plainText(media.alt_text),
    scripture: JSON.stringify(scripture),
    theme,
    terms: JSON.stringify(terms),
    source_metadata: JSON.stringify({
      parserVersion: 1,
      id: post.id,
      slug: post.slug,
      date: post.date,
      dateGmt: post.date_gmt,
      modified: post.modified,
      modifiedGmt: post.modified_gmt,
      authorId: post.author,
      categoryIds: post.categories,
      tagIds: post.tags,
      featuredMediaId: post.featured_media ?? null,
      format: post.format ?? null,
      meta: object(post.meta),
    }),
    search_text: searchText(
      [title, excerpt, authorName, theme, ...scripture, ...terms.map((term) => term.name)]
        .filter(Boolean)
        .join(' ')
    ),
  }
}

export type ParsedDevotional = ReturnType<typeof parseImpactusPost>
