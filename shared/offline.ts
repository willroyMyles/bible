import type { Translation } from './reader_study.js'
import type { TranslationCoverage } from './dashboard.js'

export const offlinePrefix = 'bible-offline-'
export const offlineManifest = '/offline-manifest'
export const offlineWorker = '/offline-worker.js'
export type OfflineConfig = {
  cache: string
  script: string
  styles: string[]
  files: string[]
  editions: Record<Translation, string>
  catalog: string
  connections: string
  commentary: string
  family: string
}

export type OfflineEdition = {
  copyright: string
  books: {
    id: string
    chapters: {
      verses: { number: number; text: string; heading?: string; footnotes?: string[] }[]
      paragraphs: number[]
    }[]
  }[]
}

export type OfflineCatalog = {
  books: { id: string; name: string; testament: string; chapterCount: number }[]
  translations: TranslationCoverage[]
}
