import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import db from '@adonisjs/lucid/services/db'
import {
  accountCookie,
  clearAccountCookie,
  digest,
  setAccountCookie,
  type AccountSession,
  type AccountUser,
} from '#services/accounts'

export default class AccountMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    ctx.account = null
    const token = ctx.request.cookie(accountCookie)
    if (typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)) {
      const session = await db.from('account_sessions').where('token_hash', digest(token)).first()
      const user: AccountUser | undefined =
        session && (await db.from('users').where('id', session.user_id).first())
      if (session && user) {
        ctx.account = { id: session.id, userId: user.id, token, user }
        await db
          .from('account_sessions')
          .where('id', session.id)
          .update({ last_used_at: new Date().toISOString() })
        setAccountCookie(ctx, token)
        ctx.response.header('Cache-Control', 'private, no-store')
      } else clearAccountCookie(ctx)
    }
    return next()
  }
}

declare module '@adonisjs/core/http' {
  interface HttpContext {
    account: AccountSession | null
  }
}
