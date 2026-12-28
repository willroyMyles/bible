import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { canImport, publicAccount } from '#services/accounts'
import { appleTouchIcon } from '#services/apple_touch_icon'
import { openGraph } from '#services/open_graph'
import pkg from '../../package.json' with { type: 'json' }
import BaseInertiaMiddleware from '@adonisjs/inertia/inertia_middleware'

export default class InertiaMiddleware extends BaseInertiaMiddleware {
  share(ctx: HttpContext) {
    /**
     * The share method is called everytime an Inertia page is rendered. In
     * certain cases, a page may get rendered before the session middleware
     * is executed. For example: During a 404 request.
     *
     * In that case, we must always assume that HttpContext is not fully hydrated
     * with all the properties
     */
    const { request } = ctx as Partial<HttpContext>

    const theme: 'light' | 'dark' | 'system' =
      request?.plainCookie('app_theme', {
        defaultValue: 'light',
        encoded: false,
      }) ?? 'light'

    /**
     * Data shared with all Inertia pages. Make sure you are using
     * transformers for rich data-types like Models.
     */
    return {
      canImport: ctx.inertia.always(canImport(ctx.account)),
      account: ctx.inertia.always(ctx.account ? publicAccount(ctx.account.user) : null),
      errors: ctx.inertia.always(this.getValidationErrors(ctx)),
      preferences: ctx.inertia.always({ theme }),
    }
  }

  flash(ctx: HttpContext) {
    /**
     * Flash messages travel in the dedicated `flash` field of the page
     * object instead of props, and the client strips them from history
     * state so they never reappear when navigating back.
     */
    const { session } = ctx as Partial<HttpContext>

    const success: string | undefined = session?.flashMessages.get('success')
    const error: string | undefined = session?.flashMessages.get('error')

    const recoveryCode: string | undefined =
      ctx.account && ctx.request.url() === '/account/recovery'
        ? session?.flashMessages.get('recoveryCode')
        : undefined
    return { success, error, recoveryCode }
  }

  async handle(ctx: HttpContext, next: NextFn) {
    await this.init(ctx)
    if (!ctx.request.header('X-Inertia'))
      ctx.view.share({ appleTouchIcon, bibleVersion: pkg.version, openGraph })

    const output = await next()
    this.dispose(ctx)

    return output
  }
}

declare module '@adonisjs/inertia/types' {
  type MiddlewareSharedProps = InferSharedProps<InertiaMiddleware>
  export interface SharedProps extends MiddlewareSharedProps {}
}
