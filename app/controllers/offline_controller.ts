import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { atlasData } from '#services/study_atlas'
import { mapProfile } from '#services/atlas_study'
import { dashboardLibrary } from '#services/dashboard'
import { devotionalSettings } from '#services/devotionals'
import type { OfflineLibrary } from '../../shared/offline.js'

function pack(data: unknown) {
  const bytes = gzipSync(JSON.stringify(data))
  return { bytes, hash: createHash('sha256').update(bytes).digest('hex') }
}

function download({ request, response }: HttpContext, { bytes, hash }: ReturnType<typeof pack>) {
  const etag = '"' + hash + '"'
  response.header('Cache-Control', 'no-store')
  response.header('ETag', etag)
  if (request.header('If-None-Match') === etag) return response.notModified()
  response.header('Content-Type', 'application/octet-stream')
  response.header('X-Offline-Hash', hash)
  return response.send(bytes, false)
}

let atlas: ReturnType<typeof pack> | undefined
export default class OfflineController {
  async atlas(ctx: HttpContext) {
    if (!atlas) {
      const ids = [
        ...atlasData.locations.map((s) => s.id),
        ...atlasData.atlasEntities
          .filter((e) => e.kind === 'place' && e.location?.coordinates)
          .map((e) => 'study-' + e.id),
      ]
      const profiles = Object.fromEntries(ids.map((id) => [id, mapProfile(id)]))
      atlas = pack({ ...atlasData, profiles })
    }
    return download(ctx, atlas)
  }

  // Public library only. Never serialize session data, import errors or raw post metadata.
  async library(ctx: HttpContext) {
    const [dashboard, settings, rows] = await Promise.all([
      dashboardLibrary(),
      devotionalSettings(),
      db
        .from('devotionals')
        .where('source', 'impactus')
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
          'scripture',
          'theme',
          'terms'
        )
        .orderBy('published_date', 'desc')
        .orderBy('id', 'asc'),
    ])
    const names = dashboard.namesAvailable
      ? await db
          .connection('names')
          .from('bible_names')
          .select(
            'id',
            'name',
            'source_key',
            'source_data',
            'hebrew_data',
            'meaning_data',
            db.raw("source_meta->>'translation' as translation")
          )
          .orderBy('name')
          .orderBy('id')
      : []
    const data: OfflineLibrary = {
      dashboard,
      translation: names[0]?.translation ?? null,
      names: names.map((n) => ({
        id: Number(n.id),
        name: n.name,
        sourceKey: n.source_key,
        data: n.source_data,
        hebrew: n.hebrew_data ?? [],
        meaning: n.meaning_data ?? null,
      })),
      settings: {
        ...settings,
        total: rows.length,
        showImages: false,
        syncing: false,
        lastError: null,
      },
      devotionals: rows.map((row) => ({
        id: row.id,
        title: row.title,
        slug: row.slug,
        excerpt: row.excerpt,
        publishedDate: row.published_date,
        authorId: row.author_id,
        author: row.author,
        authorUrl: row.author_url,
        sourceUrl: row.source_url,
        apiUrl: row.api_url,
        imageUrl: null,
        imageAlt: '',
        scripture: JSON.parse(row.scripture),
        theme: row.theme,
        terms: JSON.parse(row.terms),
      })),
    }
    ctx.response.header(
      'X-Offline-Names',
      dashboard.namesAvailable ? String(data.names.length) : 'unavailable'
    )
    ctx.response.header('X-Offline-Devotionals', String(rows.length))
    return download(ctx, pack(data))
  }
}
