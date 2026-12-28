import BodyParser from '@adonisjs/core/bodyparser_middleware'
import config from '#config/bodyparser'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
const standard = new BodyParser(config)
// Legacy clients submit the payload as a JSON string, which can double in size when escaped.
const backup = new BodyParser({ ...config, json: { ...config.json, limit: '17mb' } })
export default class RequestBodyMiddleware {
  handle(ctx: HttpContext, next: NextFn) {
    const parser =
      ctx.request.method() === 'POST' && ctx.request.url() === '/account/study-copy'
        ? backup
        : standard
    return parser.handle(ctx, next)
  }
}
