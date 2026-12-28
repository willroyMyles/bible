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
      const user: (AccountUser & { sessionId: number; lastUsed: string }) | undefined = await db
        .from('account_sessions')
        .join('users', 'users.id', 'account_sessions.user_id')
        .where('account_sessions.token_hash', digest(token))
        .select(
          'users.*',
          'account_sessions.id as sessionId',
          'account_sessions.last_used_at as lastUsed'
        )
        .first()
      if (user) {
        ctx.account = { id: user.sessionId, userId: user.id, token, user }
        if (!(Date.parse(user.lastUsed) > Date.now() - 300000)) {
          await db
            .from('account_sessions')
            .where('id', user.sessionId)
            .update({ last_used_at: new Date().toISOString() })
          setAccountCookie(ctx, token)
        }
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
