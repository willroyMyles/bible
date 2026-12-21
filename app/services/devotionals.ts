import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import db from '@adonisjs/lucid/services/db'
import {
  IMPACTUS_API,
  IMPACTUS_CATEGORY,
  parseImpactusPost,
  searchText,
  shorten,
  type ParsedDevotional,
} from '#services/impactus_parser'
import type {
  DevotionalFilters,
  DevotionalPreferences,
  DevotionalPreview,
  DevotionalSettings,
  DevotionalTerm,
} from '../../shared/devotionals.js'

export async function devotionalSettings(): Promise<DevotionalSettings> {
  const settings = await db.from('devotional_settings').where('source', 'impactus').firstOrFail()
  const count = await db.from('devotionals').where('source', 'impactus').count('* as total').first()
  return {
    pageSize: settings.page_size,
    previewLength: settings.preview_length,
    showImages: Boolean(settings.show_images),
    total: Number(count.total),
    sourceTotal: settings.source_total,
    lastSyncedAt: settings.last_synced_at,
    archiveSyncedAt: settings.archive_synced_at,
    lastError: settings.last_error,
    syncing: Number(settings.lock_until) > Date.now(),
  }
}

export function parsePreferences(input: Record<string, unknown>): DevotionalPreferences {
  const pageSize = Number(input.pageSize)
  const previewLength = Number(input.previewLength)
  if (
    ![12, 24, 48].includes(pageSize) ||
    ![160, 240, 360].includes(previewLength) ||
    ![true, false, 'true', 'false', 'on', '1', '0', undefined].includes(input.showImages as any)
  ) {
    throw new Error('Choose one of the available preview lengths and results per page.')
  }
  return {
    pageSize,
    previewLength,
    showImages: [true, 'true', 'on', '1'].includes(input.showImages as any),
  }
}

export async function saveDevotionalPreferences(preferences: DevotionalPreferences) {
  await db.from('devotional_settings').where('source', 'impactus').update({
    page_size: preferences.pageSize,
    preview_length: preferences.previewLength,
    show_images: preferences.showImages,
  })
}

export async function saveDevotionals(records: ParsedDevotional[]) {
  const ids = new Set(records.map((record) => record.source_id))
  if (ids.size !== records.length)
    throw new Error('Impactus returned duplicate posts. No saved devotionals were changed.')
  const importedAt = new Date().toISOString()
  await db.transaction(async (trx) => {
    for (const record of records) {
      await trx
        .table('devotionals')
        .insert({ ...record, imported_at: importedAt })
        .onConflict(['source', 'source_id'])
        .merge()
      const saved = await trx
        .from('devotionals')
        .where('source', 'impactus')
        .where('source_id', record.source_id)
        .select('id')
        .firstOrFail()
      await trx.from('devotional_terms').where('devotional_id', saved.id).delete()
      const terms: DevotionalTerm[] = JSON.parse(record.terms)
      if (terms.length)
        await trx.table('devotional_terms').insert(
          terms.map((term) => ({
            devotional_id: saved.id,
            kind: term.kind,
            term_id: term.id,
            name: term.name,
          }))
        )
    }
  })
}

export async function syncDevotionals(
  mode: 'latest' | 'archive',
  options: { fetcher?: typeof fetch; pauseMs?: number } = {}
) {
  const token = randomUUID()
  const acquired = await db
    .from('devotional_settings')
    .where('source', 'impactus')
    .where('lock_until', '<=', Date.now())
    .update({ lock_token: token, lock_until: Date.now() + 300_000 })
  if (!acquired)
    throw new Error(
      'An Impactus import is already running. Wait a few minutes, then refresh Settings.'
    )
  try {
    const fetcher = options.fetcher ?? fetch
    const signal = AbortSignal.timeout(240_000)
    const records: ParsedDevotional[] = []
    let totalPages = 1
    let total = 0
    // Fix the upper publication bound so a new daily post cannot shift the archive mid-import.
    const before = new Date().toISOString().replace(/\.\d{3}Z$/, '')
    for (let page = 1; page <= totalPages; page++) {
      const url = new URL(`${IMPACTUS_API}/posts`)
      url.search = new URLSearchParams({
        categories: String(IMPACTUS_CATEGORY),
        per_page: mode === 'latest' ? '30' : '100',
        page: String(page),
        orderby: 'date',
        order: 'desc',
        before,
        status: 'publish',
        _embed: 'author,wp:featuredmedia,wp:term',
        _fields:
          'id,date,date_gmt,modified,modified_gmt,slug,status,type,link,title,content,excerpt,author,featured_media,categories,tags,format,meta,_links,_embedded',
      }).toString()
      const response = await fetcher(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'BibleDevotionalImporter/1.0 (Impactus metadata index)',
        },
        signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
        redirect: 'error',
      })
      if (!response.ok)
        throw new Error(`Impactus returned HTTP ${response.status}. Try the import again later.`)
      if (!response.headers.get('content-type')?.includes('application/json'))
        throw new Error('Impactus returned a web page instead of JSON. Try again later.')
      const sourcePages = Number(response.headers.get('x-wp-totalpages'))
      const sourceTotal = Number(response.headers.get('x-wp-total'))
      const pageSize = mode === 'latest' ? 30 : 100
      if (
        !response.headers.has('x-wp-total') ||
        !response.headers.has('x-wp-totalpages') ||
        !Number.isSafeInteger(sourcePages) ||
        !Number.isSafeInteger(sourceTotal) ||
        sourceTotal < 1 ||
        sourcePages !== Math.ceil(sourceTotal / pageSize) ||
        sourcePages > 200
      ) {
        throw new Error('Impactus returned invalid pagination. No saved devotionals were changed.')
      }
      if (page === 1) {
        total = sourceTotal
        totalPages = mode === 'archive' ? sourcePages : 1
      }
      if (sourceTotal !== total)
        throw new Error(
          'The Impactus archive changed during import. Please retry; saved devotionals are unchanged.'
        )
      const payload: unknown = await response.json()
      if (
        !Array.isArray(payload) ||
        payload.length !== Math.min(pageSize, total - (page - 1) * pageSize)
      ) {
        throw new Error('Impactus returned an incomplete page. No saved devotionals were changed.')
      }
      records.push(...payload.map(parseImpactusPost))
      if (page < totalPages) await delay(options.pauseMs ?? 300, undefined, { signal })
    }
    if (signal.aborted)
      throw new Error('The import timed out. Please retry; saved devotionals are unchanged.')
    await saveDevotionals(records)
    await db
      .from('devotional_settings')
      .where('source', 'impactus')
      .where('lock_token', token)
      .update({
        last_synced_at: new Date().toISOString(),
        source_total: total,
        last_error: null,
        ...(mode === 'archive' ? { archive_synced_at: new Date().toISOString() } : {}),
      })
    return records.length
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'Error' && !('code' in error)
        ? error.message
        : 'The Impactus import could not finish. Check the connection and try again.'
    await db
      .from('devotional_settings')
      .where('source', 'impactus')
      .where('lock_token', token)
      .update({ last_error: message })
    throw new Error(message)
  } finally {
    await db
      .from('devotional_settings')
      .where('source', 'impactus')
      .where('lock_token', token)
      .update({ lock_token: null, lock_until: 0 })
  }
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

export async function listDevotionals(input: Record<string, unknown>) {
  const settings = await devotionalSettings()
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
  const query = db.from('devotionals').where('source', 'impactus')
  for (const word of searchText(filters.search).split(/\s+/).filter(Boolean)) {
    query.whereRaw("search_text LIKE ? ESCAPE '!'", [`%${word.replace(/[!%_]/g, '!$&')}%`])
  }
  if (filters.author) query.where('author_id', Number(filters.author))
  if (filters.from) query.where('published_date', '>=', filters.from)
  if (filters.to) query.where('published_date', '<=', filters.to)
  for (const kind of ['category', 'tag'] as const) {
    if (filters[kind])
      query.whereIn(
        'id',
        db
          .from('devotional_terms')
          .select('devotional_id')
          .where('kind', kind)
          .where('term_id', Number(filters[kind]))
      )
  }
  const count = await query.clone().count('* as total').first()
  const total = Number(count.total)
  const lastPage = Math.max(1, Math.ceil(total / settings.pageSize))
  const page = Math.min(
    lastPage,
    Number.isSafeInteger(Number(input.page)) && Number(input.page) > 0 ? Number(input.page) : 1
  )
  // Deliberately select preview fields only; raw source metadata stays on the server.
  const rows = await query
    .select(
      'id',
      'title',
      'slug',
      'excerpt',
      'published_date',
      'author_id',
      'author',
      'author_url',
      'source_url',
      'api_url',
      'image_url',
      'image_alt',
      'scripture',
      'theme',
      'terms'
    )
    .orderBy(
      filters.sort === 'title' ? 'title' : 'published_date',
      filters.sort === 'newest' ? 'desc' : 'asc'
    )
    .orderBy('id', 'asc')
    .limit(settings.pageSize)
    .offset((page - 1) * settings.pageSize)
  const devotionals: DevotionalPreview[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: shorten(row.excerpt, settings.previewLength),
    publishedDate: row.published_date,
    authorId: row.author_id,
    author: row.author,
    authorUrl: row.author_url,
    sourceUrl: row.source_url,
    apiUrl: row.api_url,
    imageUrl: settings.showImages ? row.image_url : null,
    imageAlt: row.image_alt,
    scripture: JSON.parse(row.scripture),
    theme: row.theme,
    terms: JSON.parse(row.terms),
  }))
  const authors = await db
    .from('devotionals')
    .where('source', 'impactus')
    .whereNotNull('author_id')
    .select('author_id as id')
    .max('author as name')
    .groupBy('author_id')
    .orderBy('name')
  const terms = await db
    .from('devotional_terms')
    .select('kind', 'term_id as id')
    .max('name as name')
    .groupBy('kind', 'term_id')
    .orderBy('name')
  return {
    devotionals,
    filters,
    authors: authors as { id: number; name: string }[],
    terms: terms as { id: number; name: string; kind: string }[],
    total,
    libraryTotal: settings.total,
    lastSyncedAt: settings.lastSyncedAt,
    syncing: settings.syncing,
    page,
    lastPage,
    pageSize: settings.pageSize,
  }
}
