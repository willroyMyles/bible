import { crossReferences, type Connections } from '../../shared/cross_references.js'
import { readFile } from 'node:fs/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import { bibleBooks, readChapter, readReference } from '#services/bible_reader'

const connections: Connections = JSON.parse(
  gunzipSync(await readFile(app.makePath('resources/bible/cross-references.json.gz'))).toString()
)

export const {
  graphBooks,
  graphEdges,
  browseReferenceGraph,
  browseReferenceSelection,
  browseBookReferences,
  browseCrossReferences,
  readChapterThreads,
} = crossReferences({ bibleBooks, readChapter, readReference }, connections)

// Compress once, not on every request. Graph data loads only when opening Graph.
export const graphPayload = JSON.stringify(graphEdges)
export const compressedGraphPayload = gzipSync(graphPayload)
