import { bookCatalog } from './bible_catalog.js'

// Match complete references only. The server checks each candidate against the KJV text.
const names = [...bookCatalog.map((b) => b.name), 'Psalm'].join('|')
const references = new RegExp(
  '\\b((?:' + names + ')\\s+[1-9]\\d*:[1-9]\\d*(?:[-–][1-9]\\d*)?)\\b(?![-–:])',
  'gi'
)
export const scriptureParts = (text: string) => text.split(references)
