import { analysisBooks } from '../app/data/analysis_books.js'
import { passageSetting } from '../app/data/analysis_settings.js'
import type { PassageAnalysis } from './passage_analysis.js'
import type { ScriptureReader } from './scripture_reader.js'
import type { ReaderAtlasEntry } from './study_atlas.js'

type SourceNote = Omit<PassageAnalysis['notes'][number], 'source' | 'sourceUrl'>
export type Commentary = Record<string, Record<string, { sourcePath: string; notes: SourceNote[] }>>

export function passageAnalysis(
  readChapter: ScriptureReader['readChapter'],
  commentary: Commentary,
  passageEntries: (book: string, chapter: number) => ReaderAtlasEntry[] = () => []
) {
  return function readPassageAnalysis(
    book: unknown,
    chapter: unknown,
    start: unknown,
    end: unknown
  ): PassageAnalysis | null {
    if ([chapter, start, end].some((v) => typeof v !== 'string' || !/^[1-9]\d{0,2}$/.test(v)))
      return null
    const selected = readChapter(book, chapter)
    if (!selected || Number(start) > Number(end) || Number(end) > selected.verses.length)
      return null
    const id = selected.selectedBook.id
    const source = commentary[id][String(selected.chapter)]
    const notes: PassageAnalysis['notes'] = source.notes
      .filter((note) => note.start <= Number(end) && note.end >= Number(start))
      .map((note) => ({
        ...note,
        source: 'henry',
        sourceUrl: `https://www.ccel.org/ccel/henry/mhcc.${source.sourcePath}.html`,
      }))
    // This range is missing from CCEL. Keep the original editorial explanation distinct.
    if (id === 'matthew' && selected.chapter === 13 && Number(start) <= 43 && Number(end) >= 36) {
      notes.push({
        start: 36,
        end: 43,
        outline: ['Jesus explains the parable of the weeds to his disciples.'],
        paragraphs: [
          'The disciples ask Jesus to explain the weeds after he leaves the crowd and enters the house. Jesus identifies the sower, field, seeds, enemy, harvest, and reapers. The explanation locates the final separation of evil and righteousness at the end of the age, under the Son of Man’s authority. It answers the disciples’ request and calls them to listen; the setting and immediate reason are given in verse 36.',
        ],
        source: 'editorial',
        sourceUrl: '/bible?book=matthew&chapter=13&verse=36&endVerse=43',
      })
    }
    return {
      reference: `${selected.selectedBook.name} ${selected.chapter}:${start}${start === end ? '' : `–${end}`}`,
      bookContext: analysisBooks[id],
      setting: passageSetting(id, selected.chapter, Number(start), Number(end)),
      notes: notes.sort((a, b) => a.start - b.start),
      // A referenced place is not necessarily the scene of the action. The UI labels these as mentions.
      places: passageEntries(id, selected.chapter)
        .filter(
          (entry) =>
            entry.kind === 'place' &&
            entry.verses.some((n) => n >= Number(start) && n <= Number(end))
        )
        .map((entry) => ({ name: entry.name, summary: entry.summary, href: `/atlas/${entry.id}` })),
    }
  }
}
