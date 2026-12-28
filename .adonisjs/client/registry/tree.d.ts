/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  offline: {
    library: typeof routes['offline.library']
    atlas: typeof routes['offline.atlas']
  }
  home: typeof routes['home']
  downloads: typeof routes['downloads']
  dashboard: typeof routes['dashboard']
  bible: {
    index: typeof routes['bible.index']
    reference: typeof routes['bible.reference']
    threads: typeof routes['bible.threads']
    chapter: typeof routes['bible.chapter']
    analysis: typeof routes['bible.analysis']
    resources: {
      catalog: typeof routes['bible.resources.catalog']
      chapter: typeof routes['bible.resources.chapter']
    }
  }
  concordance: {
    index: typeof routes['concordance.index']
    lookup: typeof routes['concordance.lookup']
    chapter: typeof routes['concordance.chapter']
    verse: typeof routes['concordance.verse']
  }
  links: {
    index: typeof routes['links.index']
  }
  studyNotes: {
    index: typeof routes['studyNotes.index']
  }
  studyPlans: {
    index: typeof routes['studyPlans.index']
    show: typeof routes['studyPlans.show']
    lesson: typeof routes['studyPlans.lesson']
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
    passage: typeof routes['atlas.passage']
    profile: typeof routes['atlas.profile']
    show: typeof routes['atlas.show']
  }
  timeline: {
    index: typeof routes['timeline.index']
  }
  familyTree: {
    index: typeof routes['familyTree.index']
  }
  devotionals: {
    index: typeof routes['devotionals.index']
  }
  settings: {
    index: typeof routes['settings.index']
    devotionals: {
      update: typeof routes['settings.devotionals.update']
      sync: typeof routes['settings.devotionals.sync']
    }
    account: typeof routes['settings.account']
  }
  search: {
    index: typeof routes['search.index']
  }
  accounts: {
    login: typeof routes['accounts.login'] & {
      form: typeof routes['accounts.login.form']
    }
    signup: typeof routes['accounts.signup'] & {
      form: typeof routes['accounts.signup.form']
    }
    forgotPassword: {
      form: typeof routes['accounts.forgot-password.form']
    }
    reset: typeof routes['accounts.reset']
    logout: typeof routes['accounts.logout']
    recovery: typeof routes['accounts.recovery']
    profile: typeof routes['accounts.profile']
    password: typeof routes['accounts.password']
    newRecoveryCode: typeof routes['accounts.new_recovery_code']
    revoke: typeof routes['accounts.revoke']
  }
  studyCopies: {
    show: typeof routes['study_copies.show']
    update: typeof routes['study_copies.update']
    remove: typeof routes['study_copies.remove']
  }
}
