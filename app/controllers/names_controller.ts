import { canImport } from '#services/accounts'
import type { JSONDataTypes } from '@adonisjs/core/types/transformers'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { searchNames, syncNames } from '#services/bible_names'
import type { HebrewName } from '../../shared/hebrew_names.js'
import type { NameMeaning } from '#services/name_meanings'

export default class NamesController {
  async index({ inertia, request, logger }: HttpContext) {
    const search = String(request.input('search', '')).trim().slice(0, 200)
    const exact = request.input('match') === 'exact'
    const pageInput = Number(request.input('page', 1))
    const requestedPage = Number.isSafeInteger(pageInput) && pageInput > 0 ? pageInput : 1
    try {
      const connection = db.connection('names')
      const summary = await connection
        .from('bible_names')
        .count('* as total')
        .max('imported_at as importedAt')
        .first()
      const query = searchNames(search, exact)
      const latest = await connection
        .from('bible_names')
        .select('source_meta')
        .orderBy('imported_at', 'desc')
        .first()
      const translation =
        typeof latest?.source_meta?.translation === 'string'
          ? (latest.source_meta.translation as string)
          : null
      const count = await query.clone().clearOrder().count('* as total').first()
      const filteredTotal = Number(count.total)
      const lastPage = Math.max(1, Math.ceil(filteredTotal / 50))
      const page = Math.min(requestedPage, lastPage)
      const records = await query
        .orderBy('name', 'asc')
        .orderBy('id', 'asc')
        .limit(50)
        .offset((page - 1) * 50)
      return inertia.render('names', {
        names: records.map((record) => ({
          id: Number(record.id),
          name: String(record.name),
          data: record.source_data as Record<string, JSONDataTypes>,
          hebrew: (record.hebrew_data as HebrewName[] | null) ?? [],
          meaning: (record.meaning_data as NameMeaning | null) ?? null,
        })),
        total: Number(summary.total),
        filteredTotal,
        page,
        lastPage,
        search,
        exact,
        importedAt: summary.importedAt ? new Date(summary.importedAt).toISOString() : null,
        databaseError: false,
        translation,
      })
    } catch (error) {
      logger.error({ err: error }, 'Unable to read Bible names')
      return inertia.render('names', {
        names: [],
        total: 0,
        filteredTotal: 0,
        page: 1,
        lastPage: 1,
        search,
        exact,
        importedAt: null,
        databaseError: true,
        translation: null,
      })
    }
  }

  async show({ params, inertia, response, logger }: HttpContext) {
    if (!/^[1-9]\d*$/.test(params.id) || !Number.isSafeInteger(Number(params.id))) {
      return response.notFound({ message: 'That name could not be found.' })
    }
    try {
      const record = await db.connection('names').from('bible_names').where('id', params.id).first()
      if (!record) return response.notFound({ message: 'That name could not be found.' })
      return inertia.render('name_entry', {
        record: {
          id: Number(record.id),
          name: String(record.name),
          data: record.source_data as Record<string, JSONDataTypes>,
          hebrew: (record.hebrew_data as HebrewName[] | null) ?? [],
          meaning: (record.meaning_data as NameMeaning | null) ?? null,
          sourceKey: String(record.source_key),
        },
      })
    } catch (error) {
      logger.error({ err: error }, 'Unable to read Bible name')
      return response.serviceUnavailable({
        message: 'The names library is temporarily unavailable. Please try again.',
      })
    }
  }

  async sync({ account, response, session, logger }: HttpContext) {
    if (!canImport(account))
      return response.forbidden({ message: 'Only library operators can import.' })
    try {
      const count = await syncNames()
      session.flash('success', `${count.toLocaleString()} names saved.`)
    } catch (error) {
      logger.error({ err: error }, 'Names sync failed')
      session.flash(
        'error',
        error instanceof Error && !('code' in error)
          ? error.message
          : 'Names could not be saved. Please check the database connection and try again.'
      )
    }
    return response.redirect().toRoute('names.index')
  }
}
