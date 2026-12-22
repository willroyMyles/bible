export type AtlasKind =
  | 'person'
  | 'place'
  | 'nation'
  | 'object'
  | 'title'
  | 'custom'
  | 'festival'
  | 'office'
  | 'measurement'
  | 'term'
export type AtlasSource = {
  id: string
  title: string
  url: string
  attribution: string
  usage: string
}
export type AtlasEntity = {
  id: string
  name: string
  qualifier: string
  kind: AtlasKind
  summary: string
  article: string[]
  references: string[]
  sources: string[]
  aliases: { name: string; reference: string }[]
  sourceRecord?: { id: string; slug: string; url: string }
  alternateNames?: string[]
  dictionary?: string[]
  groups?: string[]
  warnings?: string[]
  location?: {
    modernName: string
    confidence: 'approximate' | 'disputed' | 'unlocated'
    note: string
    coordinates?: [number, number]
    source?: string
  }
}
export type AtlasRelationship = {
  from: string
  to: string
  label: string
  family: boolean
  certainty: 'explicit' | 'qualified'
  note: string
  references: string[]
  sources?: string[]
}
export type AtlasEvent = {
  id: string
  title: string
  description: string
  entities: string[]
  references: string[]
  order: number
  date: string
  model: 'narrative' | 'historical' | 'theographic'
  sources: string[]
  warnings?: string[]
  sourceRecord?: { id: string; slug: string; url: string }
}
export type AtlasJourney = {
  id: string
  title: string
  stops: string[]
  references: string[]
  note: string
}
export type AtlasContext = {
  translation?: string
  label: string
  reference: string
  href: string
  book: string
  chapter: number
  verse: number
  endVerse: number
} | null
export type AtlasSummary = Pick<AtlasEntity, 'id' | 'name' | 'qualifier' | 'kind' | 'summary'>

export type ReaderAtlasEntry = AtlasSummary &
  Pick<AtlasEntity, 'article' | 'dictionary' | 'location' | 'warnings' | 'references'> & {
    mapPlaceId?: string
    terms: string[]
    verses: number[]
    sources: AtlasSource[]
  }
