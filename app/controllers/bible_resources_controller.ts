import type { HttpContext } from '@adonisjs/core/http'
import { bibleResources, BibleResourceError } from '#services/bible_resources'

export default class BibleResourcesController {
  async catalog({ request, response }: HttpContext) {
    try {
      return response.ok({ sources: await bibleResources.catalog(request.input('kind')) })
    } catch (error) {
      if (error instanceof BibleResourceError)
        return response.status(error.status).send({ message: error.message })
      throw error
    }
  }

  async chapter({ request, response }: HttpContext) {
    try {
      return response.ok(
        await bibleResources.chapter(
          request.input('kind'),
          request.input('source'),
          request.input('book'),
          request.input('chapter')
        )
      )
    } catch (error) {
      if (error instanceof BibleResourceError)
        return response.status(error.status).send({ message: error.message })
      throw error
    }
  }
}
