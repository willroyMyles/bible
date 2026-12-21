import { nameKey } from '#services/name_meanings'
import { strongEntries, strongEntry } from '#services/strongs'
import type { StrongSense } from '../../shared/strongs.js'
import type { HebrewName } from '../../shared/hebrew_names.js'

// TBESH distinguishes people, locations, gentilic names and titles. Do not
// transfer a person's meaning to a place with the same English spelling.
const categories: Record<string, string> = {
  'N-M-P': 'person',
  'N-F-P': 'person',
  'N--L': 'place',
  'N--PG': 'nation',
  'N--LG': 'nation',
  'N-F-LG': 'nation',
  'N--TG': 'nation',
  'N-M-T': 'pagan-god',
  'N-F-T': 'pagan-god',
  'N--T': 'title',
}

function nameLine(sense: StrongSense) {
  return sense.definition.match(/^(?:§ )?([A-Z][^="\n]*?)\s*=\s*(.+)$/m)
}

// Short glosses from the linked Strong’s or STEP definitions that do not
// use the usual name equation. Keep descriptive group meanings distinct
// from the etymology of a person's name.
const glosses: Record<string, string> = {
  H71: 'possibly stony',
  H130: 'of Edom',
  H1150: 'fountain',
  H1649: 'descendant of Gershon',
  H1651: 'inhabitant of Geshur',
  H2075: 'descendant of Zebulun',
  H2227: 'descendant of Zerah',
  H2277: 'descendant of Heber',
  H2350: 'descendant of Hupham',
  H2577: 'native of Hamath',
  H3064: 'descendant of Judah',
  H3125: 'of Greece',
  H3798: 'wall of a man',
  H3864: 'empty-hearted or afflicted',
  H4092: 'native of Midian',
  H6152: 'desert plateau, steppe',
  H6160: 'desert plain, steppe',
  H6722: 'inhabitant of Sidon',
  H7248: 'chief Magian',
  H7249: 'chief chamberlain',
  H7262: 'chief cupbearer',
  H7497: 'giants',
  H8289: 'plain, level',
  H8489: 'southward',
}

function form(id: string, sense: StrongSense, greekId?: string): HebrewName {
  // The sense gloss is usually an English name. Only extract explicit
  // meanings, never the accompanying biography or a description of a verse.
  const equation = nameLine(sense)?.[2] ?? sense.definition.match(/^§ [A-Z][\w-]*,? (".+")$/m)?.[1]
  const quoted = equation?.match(/"[^"\n]+"(?: or "[^"\n]+")*/)?.[0]
  const explicit = sense.definition.match(/^This name means (.+)$/m)?.[1].replace(/,$/, '')
  const origin = sense.definition.match(
    /^(?:§ )?[A-Z][^"\n]*?, of ([^"\n]+) ("[^"\n]+"(?: or "[^"\n]+")*)$/m
  )
  const meaning = origin ? `of ${origin[1]} (${origin[2]})` : (quoted ?? explicit)
  // For Levite the STEP lemma is the short form, while its transliteration
  // corresponds to the full spelling in Strong’s.
  return {
    id,
    spelling: id === 'H3881' ? strongEntry(id)!.lemma : sense.lemma,
    transliteration: sense.transliteration,
    meaning: meaning?.replaceAll('"', '') ?? glosses[id] ?? null,
    ...(greekId && { greekId }),
  }
}

type Candidate = {
  sense: StrongSense
  id: string
  greekId?: string
  heading: boolean
  rendering: boolean
}
const index = new Map<string, Candidate[]>()
for (const entry of strongEntries()) {
  if (entry.language === 'Aramaic') continue
  // Follow only an explicit, single Hebrew origin for Greek names.
  const greek = entry.language === 'Greek'
  const origin = greek && entry.derivation.match(/^of Hebrew origin \((H\d+)\);?$/)
  const hebrew = greek ? origin && strongEntry(origin[1]) : entry
  if (!hebrew || hebrew.language !== 'Hebrew') continue

  const renderings = entry.renderings
    .split('.')[0]
    .split(/[,;] */)
    .map((s) => s.trim())
    .filter((name) => /^[A-Z][a-zA-Z' -]*$/.test(name))
    .map(nameKey)
  for (const sense of hebrew.stepBible?.senses ?? []) {
    if (sense.language !== 'hebrew' || !categories[sense.partOfSpeech ?? '']) continue
    // A secondary gloss can refer to someone with another name (e.g. Moses
    // in Manasseh's entry). Prefer the name heading over such cross-references.
    const heading = nameLine(sense)?.[1] ?? sense.gloss ?? ''
    const labels = heading.split(/ or |, /).map(nameKey)
    if (categories[sense.partOfSpeech!] === 'nation' && sense.gloss) {
      labels.push(nameKey(sense.gloss))
      const group = sense.definition.match(/^§ ([A-Z][a-z-]+) *, of /m)?.[1]
      if (group) labels.push(nameKey(group))
    }
    for (const key of new Set(greek ? renderings : [...renderings, ...labels])) {
      // H3552 only suggests Libya as a possible identification of Chub.
      if (!key || (hebrew.id === 'H3552' && key !== 'chub')) continue
      const entries = index.get(key) ?? []
      entries.push({
        id: hebrew.id,
        sense,
        heading: labels.includes(key),
        rendering: renderings.includes(key),
        ...(greek && { greekId: entry.id }),
      })
      index.set(key, entries)
    }
  }
}

// BibleAsk groups some proper names with titles or objects. These specific
// links also cover forms whose Greek entries refer indirectly to Hebrew.
// James follows G2385 → G2384, Matthew follows the reviewed Mattithiah
// variant, and G2424 explicitly lists both Jeshua and Joshua.
const related: Record<string, [id: string, greekId?: string, meaning?: string][]> = {
  'person:jesus': [
    ['H3442', 'G2424'],
    ['H3091', 'G2424'],
  ],
  'person:lazarus': [['H499', 'G2976']],
  'person:canaan': [['H3667', undefined, 'humiliated']],
  'person:hanoch': [['H2585']],
  'person:judas': [['H3063', 'G2455']],
  'person:james': [['H3290', 'G2385']],
  'person:matthew': [['H4993', 'G3156']],
  'god:immanuel': [['H6005']],
  'god:emmanuel': [['H6005', 'G1694']],
  'god:messiah': [['H4899', undefined, 'anointed one']],
  'god:messias': [['H4899', 'G3323', 'anointed one']],
  'god:almighty': [['H7706', undefined, 'almighty, most powerful']],
  'god:god': [
    ['H410', undefined, 'God, mighty one'],
    ['H430', undefined, 'God, gods'],
  ],
  'god:lord': [['H3068']],
  'god:jehovah': [['H3068']],
  'god:jah': [['H3050', undefined, 'short form of the divine name']],
  'god:baali': [['H1180']],
  'god:michael': [['H4317']],
  'object:gabriel': [['H1403']],
  'object:abib': [['H24', undefined, 'fresh ears of barley']],
  'object:ebenezer': [['H72']],
  'object:pur': [['H6332']],
  'object:purim': [['H6332']],
  'object:thummim': [['H8550']],
  'object:urim': [['H224']],
  'nation:syrians': [['H761']],
  'nation:syria': [['H758', undefined, 'highland']],
  'nation:gentiles': [['H1471', undefined, 'nations, peoples']],
  'satan:abaddon': [['H11', 'G3', 'destruction, ruin']],
  'satan:lucifer': [['H1966']],
  'satan:satan': [['H7854', undefined, 'adversary, one who withstands']],
}

export function findHebrewNames(name: string, record: Record<string, unknown> = {}): HebrewName[] {
  const key = nameKey(name)
  let category = String(record.category ?? 'person').toLowerCase()
  if (category === 'god' && key === 'jesus') category = 'person'
  if (
    category === 'object' &&
    ['River', 'Tree', 'Well', 'Rock', 'Altar'].includes(String(record.subtype))
  ) {
    category = 'place'
  }
  const links = related[`${category}:${key}`]
  if (links) {
    return links.map(([id, greekId, meaning]) => {
      const sense = strongEntry(id)?.stepBible?.senses[0]
      if (sense?.language !== 'hebrew') throw new Error(`Missing Hebrew lexicon entry ${id}`)
      const result = form(id, sense, greekId)
      return meaning ? { ...result, meaning } : result
    })
  }

  const compatible = ({ sense }: Candidate) => {
    if (category === 'object' && record.subtype === 'Month') {
      return ['N-M-T', 'N--T'].includes(sense.partOfSpeech!)
    }
    return categories[sense.partOfSpeech!] === category
  }
  let matches = (index.get(key) ?? []).filter(compatible)
  // BibleAsk often uses the plural where the dictionary lists the singular.
  if (!matches.length && category === 'nation' && key.endsWith('s')) {
    matches = (index.get(key.slice(0, -1)) ?? []).filter(compatible)
  }
  if (matches.some((match) => !match.greekId)) matches = matches.filter((match) => !match.greekId)
  if (matches.some((match) => match.heading)) matches = matches.filter((match) => match.heading)
  if (matches.some((match) => match.rendering)) matches = matches.filter((match) => match.rendering)
  const gender = String(record.gender ?? '').toLowerCase()
  if (category === 'person' && (gender === 'male' || gender === 'female')) {
    const preferred = matches.filter(
      ({ sense }) => sense.partOfSpeech === (gender === 'male' ? 'N-M-P' : 'N-F-P')
    )
    if (preferred.length) matches = preferred
  }

  // Multiple people can share a dictionary entry. Keep distinct lexical alternatives.
  const forms = new Map<string, HebrewName>()
  for (const { id, sense, greekId } of matches) {
    const existing = forms.get(id)
    if (!existing?.meaning) {
      forms.set(id, form(id, sense, greekId))
    }
  }
  return [...forms.values()]
}
