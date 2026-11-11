import type { HttpContext } from '@adonisjs/core/http'
import { dashboardLibrary } from '#services/dashboard'

export default class DashboardController {
  async index({ inertia }: HttpContext) {
    return inertia.render('dashboard', { library: await dashboardLibrary() })
  }
}
