import type { StrongSense } from './strongs.js'

export type HebrewName = {
  id: string
  spelling: string
  transliteration: string | null
  meaning: string | null
  greekId?: string
}

export function nameLine(sense: StrongSense) {
  return sense.definition.match(/^(?:§ )?([A-Z][^="\n]*?)\s*=\s*(.+)$/m)
}

export function explicitNameMeaning(sense: StrongSense) {
  // The sense gloss is usually an English name. Only extract explicit
  // meanings, never the accompanying biography or a description of a verse.
  const equation = nameLine(sense)?.[2] ?? sense.definition.match(/^§ [A-Z][\w-]*,? (".+")$/m)?.[1]
  const quoted = equation?.match(/"[^"\n]+"(?: or "[^"\n]+")*/)?.[0]
  const explicit = sense.definition.match(/^This name means (.+)$/m)?.[1].replace(/,$/, '')
  const origin = sense.definition.match(
    /^(?:§ )?[A-Z][^"\n]*?, of ([^"\n]+) ("[^"\n]+"(?: or "[^"\n]+")*)$/m
  )
  const meaning = origin ? `of ${origin[1]} (${origin[2]})` : (quoted ?? explicit)
  return meaning?.replaceAll('"', '')
}
