import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { safeReturnTo } from '#services/accounts'

export default class RequireAccountMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    if (!ctx.account) {
      const target =
        ctx.request.method() === 'GET' ? safeReturnTo(ctx.request.url(true)) : '/settings/account'
      return ctx.response.redirect().toPath(`/login?next=${encodeURIComponent(target)}`)
    }
    ctx.response.header('Cache-Control', 'private, no-store')
    ctx.inertia.encryptHistory()
    return next()
  }
}
