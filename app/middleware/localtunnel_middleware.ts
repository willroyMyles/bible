import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import app from '@adonisjs/core/services/app'

export default class LocaltunnelMiddleware {
  handle({ request, response }: HttpContext, next: NextFn) {
    // An idle keep-alive socket can block other requests on a single-connection tunnel.
    if (app.inDev && request.hostname()?.endsWith('.loca.lt')) {
      response.response.shouldKeepAlive = false
    }

    return next()
  }
}
