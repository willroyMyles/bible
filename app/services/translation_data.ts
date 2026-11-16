import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import type { Translation } from '../../shared/reader_study.js'
import { thiagobodrukTranslations } from '../../shared/thiagobodruk_translations.js'

export type TranslationVerse = {
  number: number
  text: string
  heading?: string
  footnotes?: string[]
}
type TranslationData = {
  copyright: string
  books: { id: string; chapters: { verses: TranslationVerse[]; paragraphs: number[] }[] }[]
}
const cache = new Map<Translation, Promise<TranslationData>>()

export function loadTranslationData(code: Exclude<Translation, 'kjv'>) {
  if (!cache.has(code)) {
    const collection = thiagobodrukTranslations.some((entry) => entry.code === code)
      ? 'thiagobodruk'
      : 'scribbles'
    cache.set(
      code,
      readFile(app.makePath(`resources/bible/${collection}/${code}.json.gz`))
        .then((buffer) => JSON.parse(gunzipSync(buffer).toString()) as TranslationData)
        .catch((error) => {
          cache.delete(code)
          throw error
        })
    )
  }
  return cache.get(code)!
}
