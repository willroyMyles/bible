import { canImport } from '#services/accounts'
import { validReferences } from '#services/bible_reader'
import type { HttpContext } from '@adonisjs/core/http'
import {
  devotionalSettings,
  listDevotionals,
  parsePreferences,
  syncDevotionals,
} from '#services/devotionals'

const cookie = 'devotional-display'
function display(request: HttpContext['request']) {
  try {
    return parsePreferences(request.cookie(cookie))
  } catch {
    return undefined
  }
}
export default class DevotionalsController {
  async index({ request, inertia }: HttpContext) {
    const data = await listDevotionals(request.qs(), display(request))
    return inertia.render('devotionals', {
      ...data,
      references: validReferences(data.devotionals.flatMap((entry) => entry.scripture)),
    })
  }

  async settings({ inertia, request }: HttpContext) {
    return inertia.render('settings', {
      settings: { ...(await devotionalSettings()), ...display(request) },
    })
  }

  async update({ request, session, response }: HttpContext) {
    let preferences
    try {
      preferences = parsePreferences(request.only(['pageSize', 'previewLength', 'showImages']))
    } catch {
      session.flash('error', 'Choose one of the available display options and try again.')
      return response.redirect().toPath('/settings?tab=devotionals')
    }
    response.cookie(cookie, preferences, {
      path: '/',
      maxAge: '365 days',
      httpOnly: true,
      sameSite: 'lax',
    })
    session.flash('success', 'Devotional display settings saved.')
    return response.redirect().toPath('/settings?tab=devotionals')
  }

  async sync({ account, request, session, response, logger }: HttpContext) {
    if (!canImport(account))
      return response.forbidden({ message: 'Only library operators can import.' })
    const mode = request.input('mode')
    if (mode !== 'latest' && mode !== 'archive')
      return response.badRequest({ message: 'Choose latest or archive.' })
    try {
      const count = await syncDevotionals(mode)
      session.flash(
        'success',
        `${count.toLocaleString()} devotional previews saved${mode === 'archive' ? ' from the full archive' : ''}.`
      )
    } catch (error) {
      logger.error({ err: error }, 'Impactus import failed')
      session.flash(
        'error',
        error instanceof Error ? error.message : 'The import failed. Please try again.'
      )
    }
    const filters = request.input('libraryFilters')
    if (typeof filters === 'string') {
      const query = new URLSearchParams(filters)
      return response.redirect().toPath(`/devotionals?${query}`)
    }
    return response.redirect().toPath('/settings?tab=devotionals')
  }
}
