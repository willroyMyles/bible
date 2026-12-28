/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'offline.library': {
    methods: ["GET","HEAD"],
    pattern: '/offline/library',
    tokens: [[0,"offline"],[0,"library"]],
    types: placeholder as Registry['offline.library']['types'],
  },
  'offline.atlas': {
    methods: ["GET","HEAD"],
    pattern: '/offline/atlas',
    tokens: [[0,"offline"],[0,"atlas"]],
    types: placeholder as Registry['offline.atlas']['types'],
  },
  'home': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['home']['types'],
  },
  'downloads': {
    methods: ["GET","HEAD"],
    pattern: '/downloads',
    tokens: [[0,"downloads"]],
    types: placeholder as Registry['downloads']['types'],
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
  'bible.threads': {
    methods: ["GET","HEAD"],
    pattern: '/bible/threads',
    tokens: [[0,"bible"],[0,"threads"]],
    types: placeholder as Registry['bible.threads']['types'],
  },
  'bible.chapter': {
    methods: ["GET","HEAD"],
    pattern: '/bible/chapter',
    tokens: [[0,"bible"],[0,"chapter"]],
    types: placeholder as Registry['bible.chapter']['types'],
  },
  'bible.analysis': {
    methods: ["GET","HEAD"],
    pattern: '/bible/analysis',
    tokens: [[0,"bible"],[0,"analysis"]],
    types: placeholder as Registry['bible.analysis']['types'],
  },
  'bible.resources.catalog': {
    methods: ["GET","HEAD"],
    pattern: '/bible/resources/catalog',
    tokens: [[0,"bible"],[0,"resources"],[0,"catalog"]],
    types: placeholder as Registry['bible.resources.catalog']['types'],
  },
  'bible.resources.chapter': {
    methods: ["GET","HEAD"],
    pattern: '/bible/resources/chapter',
    tokens: [[0,"bible"],[0,"resources"],[0,"chapter"]],
    types: placeholder as Registry['bible.resources.chapter']['types'],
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
  'concordance.chapter': {
    methods: ["GET","HEAD"],
    pattern: '/concordance/chapter',
    tokens: [[0,"concordance"],[0,"chapter"]],
    types: placeholder as Registry['concordance.chapter']['types'],
  },
  'concordance.verse': {
    methods: ["GET","HEAD"],
    pattern: '/concordance/verse',
    tokens: [[0,"concordance"],[0,"verse"]],
    types: placeholder as Registry['concordance.verse']['types'],
  },
  'links.index': {
    methods: ["GET","HEAD"],
    pattern: '/links',
    tokens: [[0,"links"]],
    types: placeholder as Registry['links.index']['types'],
  },
  'studyNotes.index': {
    methods: ["GET","HEAD"],
    pattern: '/study-notes',
    tokens: [[0,"study-notes"]],
    types: placeholder as Registry['studyNotes.index']['types'],
  },
  'studyPlans.index': {
    methods: ["GET","HEAD"],
    pattern: '/study-plans',
    tokens: [[0,"study-plans"]],
    types: placeholder as Registry['studyPlans.index']['types'],
  },
  'studyPlans.show': {
    methods: ["GET","HEAD"],
    pattern: '/study-plans/:plan',
    tokens: [[0,"study-plans"],[1,"plan"]],
    types: placeholder as Registry['studyPlans.show']['types'],
  },
  'studyPlans.lesson': {
    methods: ["GET","HEAD"],
    pattern: '/study-plans/:plan/:lesson',
    tokens: [[0,"study-plans"],[1,"plan"],[1,"lesson"]],
    types: placeholder as Registry['studyPlans.lesson']['types'],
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
  'atlas.passage': {
    methods: ["GET","HEAD"],
    pattern: '/atlas/map/passage',
    tokens: [[0,"atlas"],[0,"map"],[0,"passage"]],
    types: placeholder as Registry['atlas.passage']['types'],
  },
  'atlas.profile': {
    methods: ["GET","HEAD"],
    pattern: '/atlas/map/place/:id',
    tokens: [[0,"atlas"],[0,"map"],[0,"place"],[1,"id"]],
    types: placeholder as Registry['atlas.profile']['types'],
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
  'timeline.index': {
    methods: ["GET","HEAD"],
    pattern: '/timeline',
    tokens: [[0,"timeline"]],
    types: placeholder as Registry['timeline.index']['types'],
  },
  'familyTree.index': {
    methods: ["GET","HEAD"],
    pattern: '/family-tree',
    tokens: [[0,"family-tree"]],
    types: placeholder as Registry['familyTree.index']['types'],
  },
  'devotionals.index': {
    methods: ["GET","HEAD"],
    pattern: '/devotionals',
    tokens: [[0,"devotionals"]],
    types: placeholder as Registry['devotionals.index']['types'],
  },
  'settings.index': {
    methods: ["GET","HEAD"],
    pattern: '/settings',
    tokens: [[0,"settings"]],
    types: placeholder as Registry['settings.index']['types'],
  },
  'settings.devotionals.update': {
    methods: ["POST"],
    pattern: '/settings/devotionals',
    tokens: [[0,"settings"],[0,"devotionals"]],
    types: placeholder as Registry['settings.devotionals.update']['types'],
  },
  'settings.devotionals.sync': {
    methods: ["POST"],
    pattern: '/settings/devotionals/sync',
    tokens: [[0,"settings"],[0,"devotionals"],[0,"sync"]],
    types: placeholder as Registry['settings.devotionals.sync']['types'],
  },
  'search.index': {
    methods: ["GET","HEAD"],
    pattern: '/search',
    tokens: [[0,"search"]],
    types: placeholder as Registry['search.index']['types'],
  },
  'accounts.login.form': {
    methods: ["GET","HEAD"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['accounts.login.form']['types'],
  },
  'accounts.signup.form': {
    methods: ["GET","HEAD"],
    pattern: '/signup',
    tokens: [[0,"signup"]],
    types: placeholder as Registry['accounts.signup.form']['types'],
  },
  'accounts.forgot-password.form': {
    methods: ["GET","HEAD"],
    pattern: '/forgot-password',
    tokens: [[0,"forgot-password"]],
    types: placeholder as Registry['accounts.forgot-password.form']['types'],
  },
  'accounts.signup': {
    methods: ["POST"],
    pattern: '/signup',
    tokens: [[0,"signup"]],
    types: placeholder as Registry['accounts.signup']['types'],
  },
  'accounts.login': {
    methods: ["POST"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['accounts.login']['types'],
  },
  'accounts.reset': {
    methods: ["POST"],
    pattern: '/forgot-password',
    tokens: [[0,"forgot-password"]],
    types: placeholder as Registry['accounts.reset']['types'],
  },
  'accounts.logout': {
    methods: ["POST"],
    pattern: '/logout',
    tokens: [[0,"logout"]],
    types: placeholder as Registry['accounts.logout']['types'],
  },
  'study_copies.show': {
    methods: ["GET","HEAD"],
    pattern: '/account/study-copy',
    tokens: [[0,"account"],[0,"study-copy"]],
    types: placeholder as Registry['study_copies.show']['types'],
  },
  'study_copies.update': {
    methods: ["POST"],
    pattern: '/account/study-copy',
    tokens: [[0,"account"],[0,"study-copy"]],
    types: placeholder as Registry['study_copies.update']['types'],
  },
  'study_copies.remove': {
    methods: ["DELETE"],
    pattern: '/account/study-copy',
    tokens: [[0,"account"],[0,"study-copy"]],
    types: placeholder as Registry['study_copies.remove']['types'],
  },
  'settings.account': {
    methods: ["GET","HEAD"],
    pattern: '/settings/account',
    tokens: [[0,"settings"],[0,"account"]],
    types: placeholder as Registry['settings.account']['types'],
  },
  'accounts.recovery': {
    methods: ["GET","HEAD"],
    pattern: '/account/recovery',
    tokens: [[0,"account"],[0,"recovery"]],
    types: placeholder as Registry['accounts.recovery']['types'],
  },
  'accounts.profile': {
    methods: ["POST"],
    pattern: '/settings/account/profile',
    tokens: [[0,"settings"],[0,"account"],[0,"profile"]],
    types: placeholder as Registry['accounts.profile']['types'],
  },
  'accounts.password': {
    methods: ["POST"],
    pattern: '/settings/account/password',
    tokens: [[0,"settings"],[0,"account"],[0,"password"]],
    types: placeholder as Registry['accounts.password']['types'],
  },
  'accounts.new_recovery_code': {
    methods: ["POST"],
    pattern: '/settings/account/recovery',
    tokens: [[0,"settings"],[0,"account"],[0,"recovery"]],
    types: placeholder as Registry['accounts.new_recovery_code']['types'],
  },
  'accounts.revoke': {
    methods: ["DELETE"],
    pattern: '/settings/account/sessions/:id',
    tokens: [[0,"settings"],[0,"account"],[0,"sessions"],[1,"id"]],
    types: placeholder as Registry['accounts.revoke']['types'],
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
