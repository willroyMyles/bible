import { ValidationError } from '@vinejs/vine'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { accountError, allowAccountAttempt } from '#services/accounts'

export default class AccountAttemptMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const email = ctx.request.input('email')
    if (
      !(await allowAccountAttempt(
        ctx,
        typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : undefined
      ))
    ) {
      ctx.response.header('Retry-After', '900')
      const path = ['/login', '/signup', '/forgot-password'].includes(ctx.request.url())
        ? ctx.request.url()
        : '/settings/account'
      return accountError(
        ctx,
        'credentials',
        'Too many attempts. Please wait 15 minutes and try again.',
        path
      )
    }
    try {
      return await next()
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error
      // Do not flash passwords or recovery codes back into the session.
      ctx.session.flashValidationErrors(error, false)
      const path = ['/login', '/signup', '/forgot-password'].includes(ctx.request.url())
        ? ctx.request.url()
        : '/settings/account'
      return ctx.response.redirect().toPath(path)
    }
  }
}
