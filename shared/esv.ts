import { passageLabel } from './reader_study.js'

export function esvUrl(book: string, chapter: number, verse?: number, end?: number) {
  const label = passageLabel(book, chapter, verse, end).replace('–', '-')
  return 'https://www.esv.org/' + label.replaceAll(' ', '+') + '/'
}

// Crossway limits a page to half a book. Split the affected chapters into
// smaller readings, including the ESV's separate final verse in 3 John.
const shortChapters: Record<string, number> = {
  'obadiah:1': 21,
  'haggai:2': 23,
  'philemon:1': 25,
  '2-john:1': 13,
  '3-john:1': 15,
  'jude:1': 25,
}

export function esvReading(book: string, chapter: number, verse = 1) {
  const count = shortChapters[`${book}:${chapter}`]
  if (!count) return { reference: passageLabel(book, chapter) }
  const size = Math.ceil(count / (book === 'haggai' ? 2 : 3))
  const start = Math.floor((verse - 1) / size) * size + 1
  const end = Math.min(count, start + size - 1)
  return {
    reference: passageLabel(book, chapter, start, end).replace('–', '-'),
    start,
    end,
    previous: start > 1 ? start - size : undefined,
    next: end < count ? end + 1 : undefined,
  }
}
