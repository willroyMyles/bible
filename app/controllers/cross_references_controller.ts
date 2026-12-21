import type { HttpContext } from '@adonisjs/core/http'
import {
  browseCrossReferences,
  browseReferenceGraph,
  browseReferenceSelection,
  browseBookReferences,
  compressedGraphPayload,
  graphPayload,
} from '#services/bible_cross_references'

export default class CrossReferencesController {
  async index({ request, inertia }: HttpContext) {
    if (request.input('view') === 'graph') {
      return inertia.render(
        'reference_graph',
        browseReferenceGraph(
          request.input('verse'),
          request.input('book'),
          request.input('page'),
          request.input('chapter'),
          request.input('direction'),
          request.input('votes')
        )
      )
    }
    return inertia.render('cross_references', {
      ...browseCrossReferences(
        request.input('verse'),
        request.input('testament'),
        request.input('page')
      ),
      ...browseReferenceSelection(
        request.input('verse'),
        request.input('book'),
        request.input('chapter')
      ),
    })
  }

  async bookReferences({ request }: HttpContext) {
    return browseBookReferences(
      request.input('verse'),
      request.input('book'),
      request.input('chapter'),
      request.input('target'),
      request.input('page'),
      request.input('direction'),
      request.input('votes')
    )
  }

  async graph({ request, response }: HttpContext) {
    response.header('Content-Type', 'application/json; charset=utf-8')
    response.header('Cache-Control', 'public, max-age=3600')
    response.header('Vary', 'Accept-Encoding')
    if (/\bgzip\b/.test(request.header('accept-encoding') ?? '')) {
      response.header('Content-Encoding', 'gzip')
      return response.send(compressedGraphPayload)
    }
    return response.send(graphPayload)
  }
}
