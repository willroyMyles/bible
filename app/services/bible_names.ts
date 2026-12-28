import { createHash } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import { findHebrewNames } from '#services/hebrew_names'
import { findNameMeaning } from '#services/name_meanings'

export const NAMES_ENDPOINT = 'https://bibleask.org/wp-json/bibleask-labs/v1/names'
type SourceRecord = Record<string, unknown>

function isRecord(value: unknown): value is SourceRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function searchNames(search: string, exact = false) {
  const query = db.connection('names').from('bible_names')
  if (!search) return query

  const term = search.toLowerCase()
  const marks = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g
  if (exact) {
    return query.where((names) => {
      names.whereRaw('lower(name) = ?', [term]).orWhereRaw(
        `EXISTS (
          SELECT 1 FROM jsonb_array_elements(hebrew_data) AS form
          WHERE regexp_replace(form->>'spelling', ?, '', 'g') = ?
            OR lower(form->>'transliteration') = ?
            OR lower(replace(form->>'transliteration', '.', '')) = ?
        )`,
        [marks.source, term.replace(marks, ''), term, term]
      )
    })
  }

  // Keep literal matches such as Issachar alongside the spelling correction.
  const preferredName = term === 'issac' ? 'isaac' : term
  query.orderByRaw('lower(name) = ? DESC', [preferredName])

  const pattern = `%${search.replace(/[!%_]/g, '!$&')}%`
  const unpointed = pattern.replace(marks, '')
  return query.where((details) => {
    details
      .whereRaw('lower(name) = ?', [preferredName])
      .orWhereRaw("source_data::text ILIKE ? ESCAPE '!'", [pattern])
      .orWhereRaw("meaning_data->>'text' ILIKE ? ESCAPE '!'", [pattern])
      .orWhereRaw(
        `EXISTS (
          SELECT 1 FROM jsonb_array_elements(hebrew_data) AS form
          WHERE form->>'meaning' ILIKE ? ESCAPE '!'
            OR form->>'transliteration' ILIKE ? ESCAPE '!'
            OR replace(form->>'transliteration', '.', '') ILIKE ? ESCAPE '!'
            OR regexp_replace(form->>'spelling', ?, '', 'g') LIKE ? ESCAPE '!'
        )`,
        [pattern, pattern, pattern, marks.source, unpointed === '%%' ? pattern : unpointed]
      )
  })
}

export function nameEnrichment(name: string, record: SourceRecord) {
  const meaning = findNameMeaning(name, record)
  const hebrew = findHebrewNames(name, record)
  return {
    meaning_data: meaning ? JSON.stringify(meaning) : null,
    hebrew_data: hebrew.length ? JSON.stringify(hebrew) : null,
  }
}

export function parseNames(payload: unknown) {
  let records: unknown = payload
  if (isRecord(payload)) {
    records = payload.names ?? payload.data ?? payload.results ?? payload.items
    if (isRecord(records)) records = records.names ?? records.items ?? records.results
  }
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error(
      'The response must contain a non-empty array of names. No saved names were changed.'
    )
  }

  const keys = new Set<string>()
  return records.map((entry, index) => {
    const record: SourceRecord = typeof entry === 'string' ? { name: entry } : entry
    if (!isRecord(record)) throw new Error(`Invalid name record at row ${index + 1}.`)
    const nameField = Object.keys(record).find((key) => key.toLowerCase() === 'name')
    const name = nameField ? record[nameField] : undefined
    if (typeof name !== 'string' || !name.trim()) {
      throw new Error(`Row ${index + 1} has no name field. No saved names were changed.`)
    }
    const id = record.id ?? record.ID
    const identity =
      typeof id === 'string' || typeof id === 'number' ? `id:${id}` : `name:${name.trim()}`
    const sourceKey = createHash('sha256').update(identity).digest('hex')
    if (keys.has(sourceKey))
      throw new Error(`Duplicate source identity for ${name}. Sync cancelled.`)
    keys.add(sourceKey)
    return {
      source_key: sourceKey,
      name: name.trim(),
      source_data: JSON.stringify(record),
      ...nameEnrichment(name, record),
    }
  })
}

export async function saveNames(payload: unknown) {
  const names = parseNames(payload)
  const metadata = isRecord(payload) && isRecord(payload.meta) ? payload.meta : {}
  if (metadata.total !== undefined && metadata.total !== names.length) {
    throw new Error(
      `Expected ${metadata.total} names but received ${names.length}. The source response is incomplete.`
    )
  }
  const importedAt = new Date()
  await db.connection('names').transaction(async (trx) => {
    for (let offset = 0; offset < names.length; offset += 250) {
      await trx
        .insertQuery()
        .table('bible_names')
        .insert(
          names.slice(offset, offset + 250).map((name) => ({
            ...name,
            source_meta: JSON.stringify(metadata),
            source_url: NAMES_ENDPOINT,
            imported_at: importedAt,
          }))
        )
        .onConflict('source_key')
        .merge([
          'name',
          'source_data',
          'source_meta',
          'source_url',
          'imported_at',
          'meaning_data',
          'hebrew_data',
        ])
    }
  })
  return names.length
}

let syncing: ReturnType<typeof importNames> | undefined
export function syncNames() {
  return (syncing ??= importNames().finally(() => {
    syncing = undefined
  }))
}
async function importNames() {
  const records: SourceRecord[] = []
  let totalPages = 1
  let metadata: SourceRecord = {}
  for (let page = 1; page <= totalPages; page++) {
    const url = new URL(NAMES_ENDPOINT)
    if (page > 1) url.searchParams.set('page', String(page))
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(30_000),
    })
    if (!response.ok) {
      throw new Error(`The names source returned HTTP ${response.status}. Try again later.`)
    }
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('The source returned a web page instead of JSON. Try again later.')
    }
    const payload: unknown = await response.json()
    const meta = isRecord(payload) && isRecord(payload.meta) ? payload.meta : payload
    if (page === 1 && isRecord(meta))
      metadata = isRecord(payload) && isRecord(payload.meta) ? payload.meta : {}
    const pages =
      response.headers.get('x-wp-totalpages') ??
      (isRecord(meta) ? (meta.total_pages ?? meta.totalPages) : undefined)
    if (pages !== undefined && pages !== null) {
      totalPages = Number(pages)
      if (!Number.isSafeInteger(totalPages) || totalPages < 1 || totalPages > 1000) {
        throw new Error('The source returned invalid pagination. No saved names were changed.')
      }
    }
    records.push(...parseNames(payload).map((name) => JSON.parse(name.source_data)))
  }
  return saveNames({ names: records, meta: metadata })
}
