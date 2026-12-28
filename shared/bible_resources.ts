export type ResourceKind = 'translation' | 'commentary' | 'interlinear'

export type BibleResourceSource = {
  id: string
  name: string
  language: string
  languageName: string
  website: string | null
  licenseUrl: string | null
  licenseNotes: string | null
  licenseNotice: string | null
}

export type BibleResourceChapter = {
  kind: ResourceKind
  source: BibleResourceSource
  reference: string
  sourceUrl: string
  introduction?: string
  verses: {
    number: number
    end?: number
    text: string
    heading?: string
    footnotes: string[]
    words?: {
      pos: number
      bsbPos: number
      text: string
      language: 'hebrew' | 'aramaic' | 'greek'
      transliteration: string | null
      gloss: string | null
      parsing: string | null
      parsingCode: string | null
      parsingFull: string | null
      strongs: string | null
    }[]
  }[]
  audio: { reader: string; url: string }[]
}
