import type { HttpContext } from '@adonisjs/core/http'
import {
  devotionalSettings,
  listDevotionals,
  parsePreferences,
  saveDevotionalPreferences,
  syncDevotionals,
} from '#services/devotionals'

export default class DevotionalsController {
  async index({ request, inertia }: HttpContext) {
    return inertia.render('devotionals', await listDevotionals(request.qs()))
  }

  async settings({ inertia }: HttpContext) {
    return inertia.render('settings', { settings: await devotionalSettings() })
  }

  async update({ request, session, response }: HttpContext) {
    let preferences
    try {
      preferences = parsePreferences(request.only(['pageSize', 'previewLength', 'showImages']))
    } catch {
      session.flash('error', 'Choose one of the available display options and try again.')
      return response.redirect().toRoute('settings.index')
    }
    await saveDevotionalPreferences(preferences)
    session.flash('success', 'Devotional display settings saved.')
    return response.redirect().toRoute('settings.index')
  }

  async sync({ request, session, response, logger }: HttpContext) {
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
    return response.redirect().toRoute('settings.index')
  }
}
