import { usePage } from '@inertiajs/react'
import { bookCatalog } from '../../shared/bible_catalog.js'
import { isTranslation, type ReadingVisit } from '../../shared/reader_study.js'

type Origin = Pick<ReadingVisit, 'book' | 'chapter' | 'translation' | 'verse' | 'endVerse'>

// Carry only the public reference. Never accept a return URL or serialize a study record.
export function readingOrigin({ book, chapter, translation, verse, endVerse }: Origin) {
  return [book, chapter, translation, verse, endVerse].filter((v) => v !== undefined).join('.')
}

export function useReadingOrigin() {
  const { url } = usePage()
  const value = new URL(url, 'https://bible.local').searchParams.get('from') ?? ''
  const match = /^([a-z0-9-]+)\.(\d{1,3})\.([a-z0-9]+)\.(\d{1,3})(?:\.(\d{1,3}))?$/.exec(value)
  if (!match) return null
  const [, book, ch, translation, start, end] = match
  const entry = bookCatalog.find((b) => b.id === book)
  const chapter = Number(ch)
  const verse = Number(start)
  const endVerse = end ? Number(end) : undefined
  if (
    !entry ||
    !chapter ||
    chapter > entry.chapters ||
    !isTranslation(translation) ||
    !verse ||
    (endVerse !== undefined && endVerse < verse)
  )
    return null
  return { book, chapter, translation, verse, endVerse }
}

export function useOriginParams(): Record<string, string> {
  const origin = useReadingOrigin()
  return origin ? { from: readingOrigin(origin) } : {}
}
