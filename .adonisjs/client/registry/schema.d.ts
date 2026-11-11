/* eslint-disable prettier/prettier */
/// <reference path="../manifest.d.ts" />

import type { ExtractBody, ExtractErrorResponse, ExtractQuery, ExtractQueryForGet, ExtractRawResponse, ExtractResponse, Method, PathWithRegistry, PatternsByMethod, RouteWithRegistry } from '@tuyau/core/types'
import type { InferInput, SimpleError } from '@vinejs/vine/types'
import type { routes } from './index.ts'

export type ParamValue = string | number | bigint | boolean

export interface Registry {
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
