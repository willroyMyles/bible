import { translations, translationSourceUrl, isTranslation } from '../../shared/reader_study.js'
import type { BibleResourceSource } from '../../shared/bible_resources.js'
import type { Commentary } from '../../shared/analyze_passage.js'
import type { VerseWord } from '../../shared/strongs.js'
import type { OfflineBundle } from '../../shared/offline.js'
import type { offlineReader } from './reader'

const source = (id: string, name: string): BibleResourceSource => ({
  id,
  name,
  language: 'eng',
  languageName: 'English',
  website: null,
  licenseUrl: null,
  licenseNotes: null,
  licenseNotice: null,
})
const edition = (t: (typeof translations)[number]) => source(t.code.toUpperCase(), t.name)
const henry = source('henry', 'Matthew Henry’s Concise Commentary')
const berean = source('bsb-interlinear', 'Berean Standard Bible Interlinear')
export function resourceCatalog(kind: string | undefined, bundles: OfflineBundle[]) {
  if (kind === 'translation')
    return { sources: translations.filter((t) => bundles.includes(t.code)).map(edition) }
  return { sources: kind === 'commentary' && bundles.includes('references') ? [henry] : [] }
}
export async function resourceChapter(
  params: URLSearchParams,
  reader: (
    code: (typeof translations)[number]['code']
  ) => Promise<ReturnType<typeof offlineReader>>,
  wordData: (key: string) => Promise<{ words: VerseWord[][]; positions: number[][] }>,
  commentary: () => Promise<Commentary>
) {
  const kind = params.get('kind')
  const id = params.get('source') ?? ''
  const code = id.toLowerCase()
  const bible = await reader(kind === 'translation' && isTranslation(code) ? code : 'kjv')
  const chapter = bible.read(params)
  if (!chapter) return null
  const book = chapter.selectedBook.id
  const base = { kind, reference: chapter.selectedBook.name + ' ' + chapter.chapter, audio: [] }
  if (kind === 'translation' && isTranslation(code)) {
    return {
      ...base,
      source: {
        ...edition(translations.find((t) => t.code === code)!),
        licenseNotice: chapter.copyright,
      },
      sourceUrl: translationSourceUrl(code),
      verses: chapter.verseDetails.map((v) => ({ ...v, footnotes: v.footnotes ?? [] })),
    }
  }
  if (kind === 'commentary') {
    const notes = await commentary()
    const section = notes[book][chapter.chapter]
    return {
      ...base,
      source: henry,
      sourceUrl: '/licenses/passage-analysis.txt',
      verses: section.notes.map((n) => ({
        number: n.start,
        end: n.end,
        heading: n.start === n.end ? undefined : 'Verses ' + n.start + '–' + n.end,
        text: [...n.outline, ...n.paragraphs].join('\n\n'),
        footnotes: [],
      })),
    }
  }
  if (kind !== 'interlinear' || id !== berean.id) return null
  const { words, positions } = await wordData(book + ':' + chapter.chapter)
  return {
    ...base,
    source: berean,
    sourceUrl: '/licenses/helloao.txt',
    verses: words.map((row, i) => ({
      number: i + 1,
      text: '',
      footnotes: [],
      words: row
        .map((w, j) => ({ ...w, strongs: w.id, pos: positions[i][j], bsbPos: j + 1 }))
        .sort((a, b) => a.pos - b.pos),
    })),
  }
}
