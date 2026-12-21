import { readReference } from '#services/bible_reader'
import { topicalReferences } from '../../shared/topics.js'

export const browseReferences = topicalReferences(readReference)
