import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import hash from '@adonisjs/core/services/hash'
import {
  accountError,
  clearAccountCookie,
  passwordMatches,
  recoveryCode,
  recoveryDigest,
  safeReturnTo,
  startAccountSession,
} from '#services/accounts'
import {
  signupValidator,
  loginValidator,
  resetValidator,
  profileValidator,
  passwordValidator,
  confirmValidator,
} from '#validators/account'

const accountPath = '/settings/account'
const findUser = (email: string) => db.from('users').whereRaw('lower(email) = ?', [email]).first()
const duplicate = (error: unknown) =>
  error instanceof Error && error.message.includes('UNIQUE constraint failed')

export default class AccountsController {
  async form(ctx: HttpContext) {
    if (ctx.account) return ctx.response.redirect().toPath('/settings/account')
    ctx.response.header('Cache-Control', 'no-store')
    const mode =
      ctx.request.url() === '/signup'
        ? 'signup'
        : ctx.request.url() === '/forgot-password'
          ? 'recovery'
          : 'login'
    return ctx.inertia.render('auth', { mode, next: safeReturnTo(ctx.request.input('next')) })
  }

  async signup(ctx: HttpContext) {
    if (ctx.account) return ctx.response.redirect().toPath(accountPath)
    const input = await ctx.request.validateUsing(signupValidator)
    if (await findUser(input.email))
      return accountError(
        ctx,
        'email',
        'An account already uses this email. Sign in or recover your password.',
        '/signup'
      )
    const code = recoveryCode()
    let id: number
    try {
      const ids = await db.table('users').insert({
        full_name: input.name,
        email: input.email,
        password: await hash.make(input.password),
        recovery_hash: recoveryDigest(code),
        created_at: new Date().toISOString(),
      })
      id = Number(ids[0])
    } catch (error) {
      if (duplicate(error))
        return accountError(
          ctx,
          'email',
          'An account already uses this email. Sign in or recover your password.',
          '/signup'
        )
      throw error
    }
    await startAccountSession(ctx, id)
    ctx.session.flash('recoveryCode', code)
    ctx.session.flash('success', 'Your account is ready.')
    return ctx.response.redirect().toPath('/account/recovery')
  }

  async login(ctx: HttpContext) {
    const input = await ctx.request.validateUsing(loginValidator)
    const user = await findUser(input.email)
    const next = safeReturnTo(ctx.request.input('next'))
    if (!(await passwordMatches(user, input.password)))
      return accountError(
        ctx,
        'password',
        'The email or password is incorrect.',
        `/login?next=${encodeURIComponent(next)}`
      )
    // Replacing a login in this browser also revokes its previous token.
    if (ctx.account) await db.from('account_sessions').where('id', ctx.account.id).delete()
    await startAccountSession(ctx, user.id)
    return ctx.response.redirect().toPath(next)
  }

  async logout(ctx: HttpContext) {
    if (ctx.account) await db.from('account_sessions').where('id', ctx.account.id).delete()
    clearAccountCookie(ctx)
    ctx.session.regenerate()
    ctx.inertia.clearHistory()
    ctx.session.flash('success', 'You have signed out.')
    return ctx.response.redirect().toPath('/login')
  }

  async account(ctx: HttpContext) {
    const sessions = await db
      .from('account_sessions')
      .where('user_id', ctx.account!.userId)
      .orderBy('last_used_at', 'desc')
    return ctx.inertia.render('account', {
      sessions: sessions.map((session) => ({
        id: session.id,
        device: session.device,
        createdAt: String(session.created_at),
        lastUsedAt: String(session.last_used_at),
        current: session.id === ctx.account!.id,
      })),
      hasRecoveryCode: !!ctx.account!.user.recovery_hash,
    })
  }

  async profile(ctx: HttpContext) {
    const input = await ctx.request.validateUsing(profileValidator)
    if (!(await passwordMatches(ctx.account!.user, input.current_password)))
      return accountError(
        ctx,
        'current_password',
        'Your current password is incorrect.',
        accountPath
      )
    const other = await findUser(input.email)
    if (other && other.id !== ctx.account!.userId)
      return accountError(ctx, 'email', 'This email is already in use.', accountPath)
    try {
      await db
        .from('users')
        .where('id', ctx.account!.userId)
        .update({ full_name: input.name, email: input.email, updated_at: new Date().toISOString() })
    } catch (error) {
      if (duplicate(error))
        return accountError(ctx, 'email', 'This email is already in use.', accountPath)
      throw error
    }
    ctx.session.flash('success', 'Account details saved.')
    return ctx.response.redirect().toPath(accountPath)
  }

  async password(ctx: HttpContext) {
    const input = await ctx.request.validateUsing(passwordValidator)
    if (!(await passwordMatches(ctx.account!.user, input.current_password)))
      return accountError(
        ctx,
        'current_password',
        'Your current password is incorrect.',
        accountPath
      )
    const nextPassword = await hash.make(input.password)
    const updated = await db.transaction(async (trx) => {
      const count = await trx
        .from('users')
        .where('id', ctx.account!.userId)
        .where('password', ctx.account!.user.password)
        .update({ password: nextPassword, updated_at: new Date().toISOString() })
      if (count) await trx.from('account_sessions').where('user_id', ctx.account!.userId).delete()
      return count
    })
    if (!updated)
      return accountError(
        ctx,
        'current_password',
        'Your password changed. Sign in again.',
        '/login'
      )
    await startAccountSession(ctx, ctx.account!.userId)
    ctx.session.flash('success', 'Password changed. Other sessions have been signed out.')
    return ctx.response.redirect().toPath(accountPath)
  }

  async recovery(ctx: HttpContext) {
    return ctx.inertia.render('recovery', {})
  }

  async newRecoveryCode(ctx: HttpContext) {
    const input = await ctx.request.validateUsing(confirmValidator)
    if (!(await passwordMatches(ctx.account!.user, input.current_password)))
      return accountError(
        ctx,
        'current_password',
        'Your current password is incorrect.',
        accountPath
      )
    const code = recoveryCode()
    await db
      .from('users')
      .where('id', ctx.account!.userId)
      .update({ recovery_hash: recoveryDigest(code), updated_at: new Date().toISOString() })
    ctx.session.flash('recoveryCode', code)
    return ctx.response.redirect().toPath('/account/recovery')
  }

  async reset(ctx: HttpContext) {
    const input = await ctx.request.validateUsing(resetValidator)
    const user = await findUser(input.email)
    const codeHash = recoveryDigest(input.code)
    const nextPassword = await hash.make(input.password)
    const updated =
      user &&
      (await db.transaction(async (trx) => {
        const count = await trx
          .from('users')
          .where('id', user.id)
          .where('recovery_hash', codeHash)
          .update({
            password: nextPassword,
            recovery_hash: null,
            updated_at: new Date().toISOString(),
          })
        if (count) await trx.from('account_sessions').where('user_id', user.id).delete()
        return count
      }))
    if (!updated)
      return accountError(
        ctx,
        'code',
        'The email or recovery code is incorrect, or the code has already been used.',
        '/forgot-password'
      )
    clearAccountCookie(ctx)
    ctx.session.regenerate()
    ctx.inertia.clearHistory()
    ctx.session.flash(
      'success',
      'Password reset. Sign in and generate a new recovery code in Account settings.'
    )
    return ctx.response.redirect().toPath('/login')
  }

  async revoke(ctx: HttpContext) {
    if (ctx.params.id === 'others') {
      await db
        .from('account_sessions')
        .where('user_id', ctx.account!.userId)
        .whereNot('id', ctx.account!.id)
        .delete()
    } else {
      const id = Number(ctx.params.id)
      if (!Number.isSafeInteger(id) || id < 1) return ctx.response.notFound()
      if (id === ctx.account!.id) return this.logout(ctx)
      await db
        .from('account_sessions')
        .where('user_id', ctx.account!.userId)
        .where('id', id)
        .delete()
    }
    ctx.session.flash('success', 'Sessions signed out.')
    return ctx.response.redirect().toPath(accountPath)
  }
}
