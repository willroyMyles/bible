import { Env } from '@adonisjs/core/env'
import env from '#start/env'

export function mockEsv(enabled: boolean, respond?: (url: URL, init?: RequestInit) => Response) {
  const original = globalThis.fetch
  const key = env.get('ESV_API_KEY')
  const raw = process.env.ESV_API_KEY
  env.set('ESV_API_KEY', enabled ? Env.schema.secret()('ESV_API_KEY', 'test-only-key') : undefined)
  if (!enabled) delete process.env.ESV_API_KEY
  globalThis.fetch = async (input, options) => {
    if (!String(input).startsWith('https://api.esv.org/')) return original(input, options)
    if (!respond) throw new Error('Unexpected ESV request')
    return respond(new URL(String(input)), options)
  }
  return () => {
    globalThis.fetch = original
    env.set('ESV_API_KEY', key)
    if (raw === undefined) delete process.env.ESV_API_KEY
    else process.env.ESV_API_KEY = raw
  }
}
