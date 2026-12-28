import { crossReferences, type Connections } from '../../shared/cross_references.js'
import { readFile } from 'node:fs/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import { bibleBooks, readChapter, readReference } from './bible_reader.js'

const connections: Connections = JSON.parse(
  gunzipSync(
    await readFile(new URL('../../resources/bible/cross-references.json.gz', import.meta.url))
  ).toString()
)

export const {
  graphBooks,
  graphEdges,
  browseReferenceList,
  browseReferenceGraph,
  browseReferenceSelection,
  browseBookReferences,
  browseCrossReferences,
  readChapterThreads,
} = crossReferences({ bibleBooks, readChapter, readReference }, connections)

// Compress once, not on every request. Graph data loads only when opening Graph.
export const graphPayload = JSON.stringify(graphEdges)
export const compressedGraphPayload = gzipSync(graphPayload)
