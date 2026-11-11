import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'home': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'bible.index': { paramsTuple?: []; params?: {} }
    'bible.reference': { paramsTuple?: []; params?: {} }
    'bible.chapter': { paramsTuple?: []; params?: {} }
    'concordance.index': { paramsTuple?: []; params?: {} }
    'concordance.lookup': { paramsTuple?: []; params?: {} }
    'studyNotes.index': { paramsTuple?: []; params?: {} }
    'reference.index': { paramsTuple?: []; params?: {} }
    'crossReferences.index': { paramsTuple?: []; params?: {} }
    'crossReferences.bookReferences': { paramsTuple?: []; params?: {} }
    'crossReferences.graph': { paramsTuple?: []; params?: {} }
    'names.index': { paramsTuple?: []; params?: {} }
    'names.sync': { paramsTuple?: []; params?: {} }
    'atlas.index': { paramsTuple?: []; params?: {} }
    'atlas.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'names.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'familyTree.index': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'bible.index': { paramsTuple?: []; params?: {} }
    'bible.reference': { paramsTuple?: []; params?: {} }
    'bible.chapter': { paramsTuple?: []; params?: {} }
    'concordance.index': { paramsTuple?: []; params?: {} }
    'concordance.lookup': { paramsTuple?: []; params?: {} }
    'studyNotes.index': { paramsTuple?: []; params?: {} }
    'reference.index': { paramsTuple?: []; params?: {} }
    'crossReferences.index': { paramsTuple?: []; params?: {} }
    'crossReferences.bookReferences': { paramsTuple?: []; params?: {} }
    'crossReferences.graph': { paramsTuple?: []; params?: {} }
    'names.index': { paramsTuple?: []; params?: {} }
    'atlas.index': { paramsTuple?: []; params?: {} }
    'atlas.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'names.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'familyTree.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'bible.index': { paramsTuple?: []; params?: {} }
    'bible.reference': { paramsTuple?: []; params?: {} }
    'bible.chapter': { paramsTuple?: []; params?: {} }
    'concordance.index': { paramsTuple?: []; params?: {} }
    'concordance.lookup': { paramsTuple?: []; params?: {} }
    'studyNotes.index': { paramsTuple?: []; params?: {} }
    'reference.index': { paramsTuple?: []; params?: {} }
    'crossReferences.index': { paramsTuple?: []; params?: {} }
    'crossReferences.bookReferences': { paramsTuple?: []; params?: {} }
    'crossReferences.graph': { paramsTuple?: []; params?: {} }
    'names.index': { paramsTuple?: []; params?: {} }
    'atlas.index': { paramsTuple?: []; params?: {} }
    'atlas.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'names.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'familyTree.index': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'names.sync': { paramsTuple?: []; params?: {} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}