export type OpenBibleCandidate = {
  id: string
  modernName: string
  coordinates: [number, number]
  score: number
  precision: string
}

export type OpenBiblePlace = {
  id: string
  name: string
  aliases: string[]
  types: string[]
  url: string
  references: string[]
  candidates: OpenBibleCandidate[]
}

export function candidateLabel(candidate: OpenBibleCandidate) {
  return candidate.score >= 1000 ? 'High-confidence identification' : 'Uncertain identification'
}

export function inAtlasRegion([lat, lon]: [number, number], region: string) {
  if (region === 'galilee') return lat >= 32.5 && lat <= 33.3 && lon >= 35 && lon <= 35.8
  if (region === 'judea') return lat >= 31.3 && lat <= 32 && lon >= 34.8 && lon <= 35.6
  return true
}
