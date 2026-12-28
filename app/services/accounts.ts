import env from '#start/env'
import { createHash, randomBytes } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import hash from '@adonisjs/core/services/hash'

export const accountCookie = 'bible-account'
export const digest = (value: string) => createHash('sha256').update(value).digest('hex')
export const recoveryCode = () =>
  randomBytes(20)
    .toString('hex')
    .match(/.{1,8}/g)!
    .join('-')
export const recoveryDigest = (code: string) => digest(code.replace(/[-\s]/g, '').toLowerCase())
export const publicAccount = (user: AccountUser) => ({
  id: user.id,
  name: user.full_name ?? '',
  email: user.email,
})
export type AccountUser = {
  id: number
  full_name: string | null
  email: string
  password: string
  recovery_hash: string | null
}
export type AccountSession = { id: number; userId: number; token: string; user: AccountUser }

export function canImport(account?: AccountSession | null) {
  return (
    !!account &&
    (env.get('LIBRARY_OPERATOR_IDS') ?? '')
      .split(',')
      .some((id) => id.trim() === String(account.userId))
  )
}
const cookieOptions = {
  httpOnly: true,
  secure: app.inProduction,
  sameSite: 'lax' as const,
  path: '/',
}
export function setAccountCookie(ctx: HttpContext, token: string) {
  // Browsers cap cookie lifetimes. Refresh transport persistence on use; the token itself never expires.
  ctx.response.cookie(accountCookie, token, { ...cookieOptions, maxAge: '400 days' })
}
export function clearAccountCookie(ctx: HttpContext) {
  ctx.response.clearCookie(accountCookie, cookieOptions)
}
export function safeReturnTo(value: unknown) {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\r\n]/.test(value)
  )
    return '/dashboard'
  const url = new URL(value, 'http://local')
  if (
    url.origin !== 'http://local' ||
    /^\/(login|signup|logout|forgot-password)(\/|$)/.test(url.pathname)
  )
    return '/dashboard'
  return url.pathname + url.search + url.hash
}

export async function startAccountSession(ctx: HttpContext, userId: number) {
  const token = randomBytes(32).toString('hex')
  const now = new Date().toISOString()
  await db.table('account_sessions').insert({
    user_id: userId,
    token_hash: digest(token),
    device: (ctx.request.header('user-agent') || 'Unknown browser').slice(0, 200),
    created_at: now,
    last_used_at: now,
  })
  ctx.session.regenerate()
  ctx.inertia.clearHistory()
  setAccountCookie(ctx, token)
}

// Persist throttles so restarts and multiple workers cannot reset attempt limits.
export async function allowAccountAttempt(ctx: HttpContext, email?: string) {
  const now = Date.now()
  const cutoff = now - 15 * 60_000
  return db.transaction(async (trx) => {
    await trx.from('account_attempts').where('window_start', '<', cutoff).delete()
    const keys = [{ key: digest(`ip:${ctx.request.ip()}`), limit: 40 }]
    if (email) keys.push({ key: digest(`email:${email.toLowerCase()}`), limit: 12 })
    for (const { key } of keys) {
      await trx
        .table('account_attempts')
        .insert({ key, count: 0, window_start: now })
        .onConflict('key')
        .ignore()
      await trx.from('account_attempts').where('key', key).increment('count', 1)
    }
    for (const { key, limit } of keys) {
      const row = await trx.from('account_attempts').where('key', key).firstOrFail()
      if (row.count > limit) return false
    }
    return true
  })
}

let dummyHash: Promise<string> | undefined
export async function passwordMatches(user: AccountUser | undefined, password: string) {
  dummyHash ??= hash.make(randomBytes(32).toString('hex'))
  const valid = await hash.verify(user?.password ?? (await dummyHash), password)
  return !!user && valid
}

export function accountError(ctx: HttpContext, field: string, message: string, target: string) {
  ctx.session.flash('inputErrorsBag', { [field]: message })
  return ctx.response.redirect().toPath(target)
}
