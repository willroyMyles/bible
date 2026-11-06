import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'home': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'bible.index': { paramsTuple?: []; params?: {} }
    'bible.reference': { paramsTuple?: []; params?: {} }
    'reference.index': { paramsTuple?: []; params?: {} }
    'crossReferences.index': { paramsTuple?: []; params?: {} }
    'crossReferences.bookReferences': { paramsTuple?: []; params?: {} }
    'crossReferences.graph': { paramsTuple?: []; params?: {} }
    'names.index': { paramsTuple?: []; params?: {} }
    'names.sync': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'home': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'bible.index': { paramsTuple?: []; params?: {} }
    'bible.reference': { paramsTuple?: []; params?: {} }
    'reference.index': { paramsTuple?: []; params?: {} }
    'crossReferences.index': { paramsTuple?: []; params?: {} }
    'crossReferences.bookReferences': { paramsTuple?: []; params?: {} }
    'crossReferences.graph': { paramsTuple?: []; params?: {} }
    'names.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'home': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'bible.index': { paramsTuple?: []; params?: {} }
    'bible.reference': { paramsTuple?: []; params?: {} }
    'reference.index': { paramsTuple?: []; params?: {} }
    'crossReferences.index': { paramsTuple?: []; params?: {} }
    'crossReferences.bookReferences': { paramsTuple?: []; params?: {} }
    'crossReferences.graph': { paramsTuple?: []; params?: {} }
    'names.index': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'names.sync': { paramsTuple?: []; params?: {} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}