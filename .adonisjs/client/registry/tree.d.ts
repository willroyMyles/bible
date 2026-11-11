/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  home: typeof routes['home']
  dashboard: typeof routes['dashboard']
  bible: {
    index: typeof routes['bible.index']
    reference: typeof routes['bible.reference']
    chapter: typeof routes['bible.chapter']
  }
  concordance: {
    index: typeof routes['concordance.index']
    lookup: typeof routes['concordance.lookup']
  }
  studyNotes: {
    index: typeof routes['studyNotes.index']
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
    show: typeof routes['names.show']
  }
  atlas: {
    index: typeof routes['atlas.index']
    show: typeof routes['atlas.show']
  }
  familyTree: {
    index: typeof routes['familyTree.index']
  }
}
