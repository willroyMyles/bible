/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  home: typeof routes['home']
  dashboard: typeof routes['dashboard']
  bible: {
    index: typeof routes['bible.index']
    reference: typeof routes['bible.reference']
  }
  reference: {
    index: typeof routes['reference.index']
  }
  crossReferences: {
    index: typeof routes['crossReferences.index']
    bookReferences: typeof routes['crossReferences.bookReferences']
    graph: typeof routes['crossReferences.graph']
  }
  names: {
    index: typeof routes['names.index']
    sync: typeof routes['names.sync']
  }
}
