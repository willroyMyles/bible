/* eslint-disable prettier/prettier */
/// <reference path="../manifest.d.ts" />

import type { ExtractBody, ExtractErrorResponse, ExtractQuery, ExtractQueryForGet, ExtractRawResponse, ExtractResponse, Method, PathWithRegistry, PatternsByMethod, RouteWithRegistry } from '@tuyau/core/types'
import type { InferInput, SimpleError } from '@vinejs/vine/types'
import type { routes } from './index.ts'

export type ParamValue = string | number | bigint | boolean

export interface Registry {
  'offline.library': {
    methods: ["GET","HEAD"]
    pattern: '/offline/library'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/offline_controller').default['library']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/offline_controller').default['library']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/offline_controller').default['library']>>>
    }
  }
  'offline.atlas': {
    methods: ["GET","HEAD"]
    pattern: '/offline/atlas'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/offline_controller').default['atlas']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/offline_controller').default['atlas']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/offline_controller').default['atlas']>>>
    }
  }
  'home': {
    methods: ["GET","HEAD"]
    pattern: '/'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'downloads': {
    methods: ["GET","HEAD"]
    pattern: '/downloads'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'dashboard': {
    methods: ["GET","HEAD"]
    pattern: '/dashboard'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/dashboard_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/dashboard_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/dashboard_controller').default['index']>>>
    }
  }
  'bible.index': {
    methods: ["GET","HEAD"]
    pattern: '/bible'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['index']>>>
    }
  }
  'bible.reference': {
    methods: ["GET","HEAD"]
    pattern: '/bible/reference'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['reference']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['reference']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['reference']>>>
    }
  }
  'bible.threads': {
    methods: ["GET","HEAD"]
    pattern: '/bible/threads'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['threads']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['threads']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['threads']>>>
    }
  }
  'bible.chapter': {
    methods: ["GET","HEAD"]
    pattern: '/bible/chapter'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['chapter']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['chapter']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['chapter']>>>
    }
  }
  'bible.analysis': {
    methods: ["GET","HEAD"]
    pattern: '/bible/analysis'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['analysis']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['analysis']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/bible_controller').default['analysis']>>>
    }
  }
  'bible.resources.catalog': {
    methods: ["GET","HEAD"]
    pattern: '/bible/resources/catalog'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/bible_resources_controller').default['catalog']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/bible_resources_controller').default['catalog']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/bible_resources_controller').default['catalog']>>>
    }
  }
  'bible.resources.chapter': {
    methods: ["GET","HEAD"]
    pattern: '/bible/resources/chapter'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/bible_resources_controller').default['chapter']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/bible_resources_controller').default['chapter']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/bible_resources_controller').default['chapter']>>>
    }
  }
  'concordance.index': {
    methods: ["GET","HEAD"]
    pattern: '/concordance'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['index']>>>
    }
  }
  'concordance.lookup': {
    methods: ["GET","HEAD"]
    pattern: '/concordance/lookup'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['lookup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['lookup']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['lookup']>>>
    }
  }
  'concordance.chapter': {
    methods: ["GET","HEAD"]
    pattern: '/concordance/chapter'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['chapter']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['chapter']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['chapter']>>>
    }
  }
  'concordance.verse': {
    methods: ["GET","HEAD"]
    pattern: '/concordance/verse'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['verse']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['verse']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/concordance_controller').default['verse']>>>
    }
  }
  'links.index': {
    methods: ["GET","HEAD"]
    pattern: '/links'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'studyNotes.index': {
    methods: ["GET","HEAD"]
    pattern: '/study-notes'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'studyPlans.index': {
    methods: ["GET","HEAD"]
    pattern: '/study-plans'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/study_plans_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/study_plans_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/study_plans_controller').default['index']>>>
    }
  }
  'studyPlans.show': {
    methods: ["GET","HEAD"]
    pattern: '/study-plans/:plan'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { plan: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/study_plans_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/study_plans_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/study_plans_controller').default['index']>>>
    }
  }
  'studyPlans.lesson': {
    methods: ["GET","HEAD"]
    pattern: '/study-plans/:plan/:lesson'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { plan: ParamValue; lesson: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/study_plans_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/study_plans_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/study_plans_controller').default['index']>>>
    }
  }
  'reference.index': {
    methods: ["GET","HEAD"]
    pattern: '/reference'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/references_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/references_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/references_controller').default['index']>>>
    }
  }
  'crossReferences.index': {
    methods: ["GET","HEAD"]
    pattern: '/cross-references'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cross_references_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cross_references_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/cross_references_controller').default['index']>>>
    }
  }
  'crossReferences.bookReferences': {
    methods: ["GET","HEAD"]
    pattern: '/cross-references/book-references'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cross_references_controller').default['bookReferences']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cross_references_controller').default['bookReferences']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/cross_references_controller').default['bookReferences']>>>
    }
  }
  'crossReferences.graph': {
    methods: ["GET","HEAD"]
    pattern: '/cross-references/graph-data'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cross_references_controller').default['graph']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cross_references_controller').default['graph']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/cross_references_controller').default['graph']>>>
    }
  }
  'names.index': {
    methods: ["GET","HEAD"]
    pattern: '/names'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/names_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/names_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/names_controller').default['index']>>>
    }
  }
  'names.sync': {
    methods: ["POST"]
    pattern: '/names/sync'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/names_controller').default['sync']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/names_controller').default['sync']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/names_controller').default['sync']>>>
    }
  }
  'atlas.index': {
    methods: ["GET","HEAD"]
    pattern: '/atlas'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['index']>>>
    }
  }
  'atlas.passage': {
    methods: ["GET","HEAD"]
    pattern: '/atlas/map/passage'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['passage']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['passage']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['passage']>>>
    }
  }
  'atlas.profile': {
    methods: ["GET","HEAD"]
    pattern: '/atlas/map/place/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['profile']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['profile']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['profile']>>>
    }
  }
  'atlas.show': {
    methods: ["GET","HEAD"]
    pattern: '/atlas/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/atlas_controller').default['show']>>>
    }
  }
  'names.show': {
    methods: ["GET","HEAD"]
    pattern: '/names/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/names_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/names_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/names_controller').default['show']>>>
    }
  }
  'timeline.index': {
    methods: ["GET","HEAD"]
    pattern: '/timeline'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
      rawResponse: ExtractRawResponse<unknown>
    }
  }
  'familyTree.index': {
    methods: ["GET","HEAD"]
    pattern: '/family-tree'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/family_tree_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/family_tree_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/family_tree_controller').default['index']>>>
    }
  }
  'devotionals.index': {
    methods: ["GET","HEAD"]
    pattern: '/devotionals'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['index']>>>
    }
  }
  'settings.index': {
    methods: ["GET","HEAD"]
    pattern: '/settings'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['settings']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['settings']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['settings']>>>
    }
  }
  'settings.devotionals.update': {
    methods: ["POST"]
    pattern: '/settings/devotionals'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['update']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['update']>>>
    }
  }
  'settings.devotionals.sync': {
    methods: ["POST"]
    pattern: '/settings/devotionals/sync'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['sync']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['sync']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/devotionals_controller').default['sync']>>>
    }
  }
  'search.index': {
    methods: ["GET","HEAD"]
    pattern: '/search'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/search_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/search_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/search_controller').default['index']>>>
    }
  }
  'accounts.login.form': {
    methods: ["GET","HEAD"]
    pattern: '/login'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['form']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['form']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['form']>>>
    }
  }
  'accounts.signup.form': {
    methods: ["GET","HEAD"]
    pattern: '/signup'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['form']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['form']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['form']>>>
    }
  }
  'accounts.forgot-password.form': {
    methods: ["GET","HEAD"]
    pattern: '/forgot-password'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['form']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['form']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['form']>>>
    }
  }
  'accounts.signup': {
    methods: ["POST"]
    pattern: '/signup'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').signupValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').signupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['signup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['signup']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['signup']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'accounts.login': {
    methods: ["POST"]
    pattern: '/login'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').loginValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').loginValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['login']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['login']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['login']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'accounts.reset': {
    methods: ["POST"]
    pattern: '/forgot-password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').resetValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').resetValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['reset']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['reset']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['reset']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'accounts.logout': {
    methods: ["POST"]
    pattern: '/logout'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['logout']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['logout']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['logout']>>>
    }
  }
  'study_copies.show': {
    methods: ["GET","HEAD"]
    pattern: '/account/study-copy'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/study_copies_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/study_copies_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/study_copies_controller').default['show']>>>
    }
  }
  'study_copies.update': {
    methods: ["POST"]
    pattern: '/account/study-copy'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/study_copies_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/study_copies_controller').default['update']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/study_copies_controller').default['update']>>>
    }
  }
  'study_copies.remove': {
    methods: ["DELETE"]
    pattern: '/account/study-copy'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/study_copies_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/study_copies_controller').default['update']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/study_copies_controller').default['update']>>>
    }
  }
  'settings.account': {
    methods: ["GET","HEAD"]
    pattern: '/settings/account'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['account']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['account']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['account']>>>
    }
  }
  'accounts.recovery': {
    methods: ["GET","HEAD"]
    pattern: '/account/recovery'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['recovery']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['recovery']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['recovery']>>>
    }
  }
  'accounts.profile': {
    methods: ["POST"]
    pattern: '/settings/account/profile'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').profileValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').profileValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['profile']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['profile']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['profile']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'accounts.password': {
    methods: ["POST"]
    pattern: '/settings/account/password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').passwordValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').passwordValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['password']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['password']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['password']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'accounts.new_recovery_code': {
    methods: ["POST"]
    pattern: '/settings/account/recovery'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').confirmValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').confirmValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['newRecoveryCode']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['newRecoveryCode']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['newRecoveryCode']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'accounts.revoke': {
    methods: ["DELETE"]
    pattern: '/settings/account/sessions/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['revoke']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['revoke']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/accounts_controller').default['revoke']>>>
    }
  }
}

export namespace Route {
  export type Request<Name extends keyof typeof routes> = RouteWithRegistry.Request<typeof routes, Name>
  export type Response<Name extends keyof typeof routes> = RouteWithRegistry.Response<typeof routes, Name>
  export type Params<Name extends keyof typeof routes> = RouteWithRegistry.Params<typeof routes, Name>
  export type Body<Name extends keyof typeof routes> = RouteWithRegistry.Body<typeof routes, Name>
  export type Query<Name extends keyof typeof routes> = RouteWithRegistry.Query<typeof routes, Name>
  export type Error<Name extends keyof typeof routes> = RouteWithRegistry.Error<typeof routes, Name>
}

export namespace Path {
  export type Request<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Request<typeof routes, M, P>
  export type Response<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Response<typeof routes, M, P>
  export type Params<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Params<typeof routes, M, P>
  export type Body<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Body<typeof routes, M, P>
  export type Query<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Query<typeof routes, M, P>
  export type Error<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Error<typeof routes, M, P>
}
