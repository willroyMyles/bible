import type { JSONDataTypes } from '@adonisjs/core/types/transformers'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { syncNames } from '#services/bible_names'
import type { NameMeaning } from '#services/name_meanings'

export default class NamesController {
  async index({ inertia, request, logger }: HttpContext) {
    const search = String(request.input('search', '')).trim().slice(0, 200)
    const pageInput = Number(request.input('page', 1))
    const requestedPage = Number.isSafeInteger(pageInput) && pageInput > 0 ? pageInput : 1
    try {
      const connection = db.connection('names')
      const summary = await connection
        .from('bible_names')
        .count('* as total')
        .max('imported_at as importedAt')
        .first()
      const query = connection.from('bible_names')
      const latest = await connection
        .from('bible_names')
        .select('source_meta')
        .orderBy('imported_at', 'desc')
        .first()
      const translation =
        typeof latest?.source_meta?.translation === 'string'
          ? (latest.source_meta.translation as string)
          : null
      if (search) {
        const pattern = `%${search.replace(/[!%_]/g, '!$&')}%`
        query.where((details) => {
          details
            .whereRaw("source_data::text ILIKE ? ESCAPE '!'", [pattern])
            .orWhereRaw("meaning_data->>'text' ILIKE ? ESCAPE '!'", [pattern])
        })
      }
      const count = await query.clone().count('* as total').first()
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
          meaning: (record.meaning_data as NameMeaning | null) ?? null,
        })),
        total: Number(summary.total),
        filteredTotal,
        page,
        lastPage,
        search,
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
        importedAt: null,
        databaseError: true,
        translation: null,
      })
    }
  }

  async sync({ response, session, logger }: HttpContext) {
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
