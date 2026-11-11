/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'home': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['home']['types'],
  },
  'dashboard': {
    methods: ["GET","HEAD"],
    pattern: '/dashboard',
    tokens: [[0,"dashboard"]],
    types: placeholder as Registry['dashboard']['types'],
  },
  'bible.index': {
    methods: ["GET","HEAD"],
    pattern: '/bible',
    tokens: [[0,"bible"]],
    types: placeholder as Registry['bible.index']['types'],
  },
  'bible.reference': {
    methods: ["GET","HEAD"],
    pattern: '/bible/reference',
    tokens: [[0,"bible"],[0,"reference"]],
    types: placeholder as Registry['bible.reference']['types'],
  },
  'bible.chapter': {
    methods: ["GET","HEAD"],
    pattern: '/bible/chapter',
    tokens: [[0,"bible"],[0,"chapter"]],
    types: placeholder as Registry['bible.chapter']['types'],
  },
  'concordance.index': {
    methods: ["GET","HEAD"],
    pattern: '/concordance',
    tokens: [[0,"concordance"]],
    types: placeholder as Registry['concordance.index']['types'],
  },
  'concordance.lookup': {
    methods: ["GET","HEAD"],
    pattern: '/concordance/lookup',
    tokens: [[0,"concordance"],[0,"lookup"]],
    types: placeholder as Registry['concordance.lookup']['types'],
  },
  'studyNotes.index': {
    methods: ["GET","HEAD"],
    pattern: '/study-notes',
    tokens: [[0,"study-notes"]],
    types: placeholder as Registry['studyNotes.index']['types'],
  },
  'reference.index': {
    methods: ["GET","HEAD"],
    pattern: '/reference',
    tokens: [[0,"reference"]],
    types: placeholder as Registry['reference.index']['types'],
  },
  'crossReferences.index': {
    methods: ["GET","HEAD"],
    pattern: '/cross-references',
    tokens: [[0,"cross-references"]],
    types: placeholder as Registry['crossReferences.index']['types'],
  },
  'crossReferences.bookReferences': {
    methods: ["GET","HEAD"],
    pattern: '/cross-references/book-references',
    tokens: [[0,"cross-references"],[0,"book-references"]],
    types: placeholder as Registry['crossReferences.bookReferences']['types'],
  },
  'crossReferences.graph': {
    methods: ["GET","HEAD"],
    pattern: '/cross-references/graph-data',
    tokens: [[0,"cross-references"],[0,"graph-data"]],
    types: placeholder as Registry['crossReferences.graph']['types'],
  },
  'names.index': {
    methods: ["GET","HEAD"],
    pattern: '/names',
    tokens: [[0,"names"]],
    types: placeholder as Registry['names.index']['types'],
  },
  'names.sync': {
    methods: ["POST"],
    pattern: '/names/sync',
    tokens: [[0,"names"],[0,"sync"]],
    types: placeholder as Registry['names.sync']['types'],
  },
  'atlas.index': {
    methods: ["GET","HEAD"],
    pattern: '/atlas',
    tokens: [[0,"atlas"]],
    types: placeholder as Registry['atlas.index']['types'],
  },
  'atlas.show': {
    methods: ["GET","HEAD"],
    pattern: '/atlas/:id',
    tokens: [[0,"atlas"],[1,"id"]],
    types: placeholder as Registry['atlas.show']['types'],
  },
  'names.show': {
    methods: ["GET","HEAD"],
    pattern: '/names/:id',
    tokens: [[0,"names"],[1,"id"]],
    types: placeholder as Registry['names.show']['types'],
  },
  'familyTree.index': {
    methods: ["GET","HEAD"],
    pattern: '/family-tree',
    tokens: [[0,"family-tree"]],
    types: placeholder as Registry['familyTree.index']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
