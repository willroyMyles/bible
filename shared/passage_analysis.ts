export type AnalysisBookContext = {
  writer: string
  audience: string
  when: string
  where: string
  why: string
  references: string[]
}

export type PassageAnalysis = {
  reference: string
  bookContext: AnalysisBookContext
  setting?: { when: string; where: string; references: string[] }
  notes: {
    start: number
    end: number
    outline: string[]
    paragraphs: string[]
    source: 'henry' | 'editorial'
    sourceUrl: string
    sourceEnd?: number
  }[]
  places: { name: string; summary: string; href: string }[]
}
