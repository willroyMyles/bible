import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'offline.library': { paramsTuple?: []; params?: {} }
    'offline.atlas': { paramsTuple?: []; params?: {} }
    'home': { paramsTuple?: []; params?: {} }
    'downloads': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'bible.index': { paramsTuple?: []; params?: {} }
    'bible.reference': { paramsTuple?: []; params?: {} }
    'bible.threads': { paramsTuple?: []; params?: {} }
    'bible.chapter': { paramsTuple?: []; params?: {} }
    'bible.analysis': { paramsTuple?: []; params?: {} }
    'bible.resources.catalog': { paramsTuple?: []; params?: {} }
    'bible.resources.chapter': { paramsTuple?: []; params?: {} }
    'concordance.index': { paramsTuple?: []; params?: {} }
    'concordance.lookup': { paramsTuple?: []; params?: {} }
    'concordance.chapter': { paramsTuple?: []; params?: {} }
    'concordance.verse': { paramsTuple?: []; params?: {} }
    'links.index': { paramsTuple?: []; params?: {} }
    'studyNotes.index': { paramsTuple?: []; params?: {} }
    'studyPlans.index': { paramsTuple?: []; params?: {} }
    'studyPlans.show': { paramsTuple: [ParamValue]; params: {'plan': ParamValue} }
    'studyPlans.lesson': { paramsTuple: [ParamValue,ParamValue]; params: {'plan': ParamValue,'lesson': ParamValue} }
    'reference.index': { paramsTuple?: []; params?: {} }
    'crossReferences.index': { paramsTuple?: []; params?: {} }
    'crossReferences.bookReferences': { paramsTuple?: []; params?: {} }
    'crossReferences.graph': { paramsTuple?: []; params?: {} }
    'names.index': { paramsTuple?: []; params?: {} }
    'names.sync': { paramsTuple?: []; params?: {} }
    'atlas.index': { paramsTuple?: []; params?: {} }
    'atlas.passage': { paramsTuple?: []; params?: {} }
    'atlas.profile': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'atlas.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'names.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'timeline.index': { paramsTuple?: []; params?: {} }
    'familyTree.index': { paramsTuple?: []; params?: {} }
    'devotionals.index': { paramsTuple?: []; params?: {} }
    'settings.index': { paramsTuple?: []; params?: {} }
    'settings.devotionals.update': { paramsTuple?: []; params?: {} }
    'settings.devotionals.sync': { paramsTuple?: []; params?: {} }
    'search.index': { paramsTuple?: []; params?: {} }
    'accounts.login.form': { paramsTuple?: []; params?: {} }
    'accounts.signup.form': { paramsTuple?: []; params?: {} }
    'accounts.forgot-password.form': { paramsTuple?: []; params?: {} }
    'accounts.signup': { paramsTuple?: []; params?: {} }
    'accounts.login': { paramsTuple?: []; params?: {} }
    'accounts.reset': { paramsTuple?: []; params?: {} }
    'accounts.logout': { paramsTuple?: []; params?: {} }
    'study_copies.show': { paramsTuple?: []; params?: {} }
    'study_copies.update': { paramsTuple?: []; params?: {} }
    'study_copies.remove': { paramsTuple?: []; params?: {} }
    'settings.account': { paramsTuple?: []; params?: {} }
    'accounts.recovery': { paramsTuple?: []; params?: {} }
    'accounts.profile': { paramsTuple?: []; params?: {} }
    'accounts.password': { paramsTuple?: []; params?: {} }
    'accounts.new_recovery_code': { paramsTuple?: []; params?: {} }
    'accounts.revoke': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  GET: {
    'offline.library': { paramsTuple?: []; params?: {} }
    'offline.atlas': { paramsTuple?: []; params?: {} }
    'home': { paramsTuple?: []; params?: {} }
    'downloads': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'bible.index': { paramsTuple?: []; params?: {} }
    'bible.reference': { paramsTuple?: []; params?: {} }
    'bible.threads': { paramsTuple?: []; params?: {} }
    'bible.chapter': { paramsTuple?: []; params?: {} }
    'bible.analysis': { paramsTuple?: []; params?: {} }
    'bible.resources.catalog': { paramsTuple?: []; params?: {} }
    'bible.resources.chapter': { paramsTuple?: []; params?: {} }
    'concordance.index': { paramsTuple?: []; params?: {} }
    'concordance.lookup': { paramsTuple?: []; params?: {} }
    'concordance.chapter': { paramsTuple?: []; params?: {} }
    'concordance.verse': { paramsTuple?: []; params?: {} }
    'links.index': { paramsTuple?: []; params?: {} }
    'studyNotes.index': { paramsTuple?: []; params?: {} }
    'studyPlans.index': { paramsTuple?: []; params?: {} }
    'studyPlans.show': { paramsTuple: [ParamValue]; params: {'plan': ParamValue} }
    'studyPlans.lesson': { paramsTuple: [ParamValue,ParamValue]; params: {'plan': ParamValue,'lesson': ParamValue} }
    'reference.index': { paramsTuple?: []; params?: {} }
    'crossReferences.index': { paramsTuple?: []; params?: {} }
    'crossReferences.bookReferences': { paramsTuple?: []; params?: {} }
    'crossReferences.graph': { paramsTuple?: []; params?: {} }
    'names.index': { paramsTuple?: []; params?: {} }
    'atlas.index': { paramsTuple?: []; params?: {} }
    'atlas.passage': { paramsTuple?: []; params?: {} }
    'atlas.profile': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'atlas.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'names.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'timeline.index': { paramsTuple?: []; params?: {} }
    'familyTree.index': { paramsTuple?: []; params?: {} }
    'devotionals.index': { paramsTuple?: []; params?: {} }
    'settings.index': { paramsTuple?: []; params?: {} }
    'search.index': { paramsTuple?: []; params?: {} }
    'accounts.login.form': { paramsTuple?: []; params?: {} }
    'accounts.signup.form': { paramsTuple?: []; params?: {} }
    'accounts.forgot-password.form': { paramsTuple?: []; params?: {} }
    'study_copies.show': { paramsTuple?: []; params?: {} }
    'settings.account': { paramsTuple?: []; params?: {} }
    'accounts.recovery': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'offline.library': { paramsTuple?: []; params?: {} }
    'offline.atlas': { paramsTuple?: []; params?: {} }
    'home': { paramsTuple?: []; params?: {} }
    'downloads': { paramsTuple?: []; params?: {} }
    'dashboard': { paramsTuple?: []; params?: {} }
    'bible.index': { paramsTuple?: []; params?: {} }
    'bible.reference': { paramsTuple?: []; params?: {} }
    'bible.threads': { paramsTuple?: []; params?: {} }
    'bible.chapter': { paramsTuple?: []; params?: {} }
    'bible.analysis': { paramsTuple?: []; params?: {} }
    'bible.resources.catalog': { paramsTuple?: []; params?: {} }
    'bible.resources.chapter': { paramsTuple?: []; params?: {} }
    'concordance.index': { paramsTuple?: []; params?: {} }
    'concordance.lookup': { paramsTuple?: []; params?: {} }
    'concordance.chapter': { paramsTuple?: []; params?: {} }
    'concordance.verse': { paramsTuple?: []; params?: {} }
    'links.index': { paramsTuple?: []; params?: {} }
    'studyNotes.index': { paramsTuple?: []; params?: {} }
    'studyPlans.index': { paramsTuple?: []; params?: {} }
    'studyPlans.show': { paramsTuple: [ParamValue]; params: {'plan': ParamValue} }
    'studyPlans.lesson': { paramsTuple: [ParamValue,ParamValue]; params: {'plan': ParamValue,'lesson': ParamValue} }
    'reference.index': { paramsTuple?: []; params?: {} }
    'crossReferences.index': { paramsTuple?: []; params?: {} }
    'crossReferences.bookReferences': { paramsTuple?: []; params?: {} }
    'crossReferences.graph': { paramsTuple?: []; params?: {} }
    'names.index': { paramsTuple?: []; params?: {} }
    'atlas.index': { paramsTuple?: []; params?: {} }
    'atlas.passage': { paramsTuple?: []; params?: {} }
    'atlas.profile': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'atlas.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'names.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'timeline.index': { paramsTuple?: []; params?: {} }
    'familyTree.index': { paramsTuple?: []; params?: {} }
    'devotionals.index': { paramsTuple?: []; params?: {} }
    'settings.index': { paramsTuple?: []; params?: {} }
    'search.index': { paramsTuple?: []; params?: {} }
    'accounts.login.form': { paramsTuple?: []; params?: {} }
    'accounts.signup.form': { paramsTuple?: []; params?: {} }
    'accounts.forgot-password.form': { paramsTuple?: []; params?: {} }
    'study_copies.show': { paramsTuple?: []; params?: {} }
    'settings.account': { paramsTuple?: []; params?: {} }
    'accounts.recovery': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'names.sync': { paramsTuple?: []; params?: {} }
    'settings.devotionals.update': { paramsTuple?: []; params?: {} }
    'settings.devotionals.sync': { paramsTuple?: []; params?: {} }
    'accounts.signup': { paramsTuple?: []; params?: {} }
    'accounts.login': { paramsTuple?: []; params?: {} }
    'accounts.reset': { paramsTuple?: []; params?: {} }
    'accounts.logout': { paramsTuple?: []; params?: {} }
    'study_copies.update': { paramsTuple?: []; params?: {} }
    'accounts.profile': { paramsTuple?: []; params?: {} }
    'accounts.password': { paramsTuple?: []; params?: {} }
    'accounts.new_recovery_code': { paramsTuple?: []; params?: {} }
  }
  DELETE: {
    'study_copies.remove': { paramsTuple?: []; params?: {} }
    'accounts.revoke': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}