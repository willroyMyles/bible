import { bookCatalog } from './bible_catalog.js'
import { highlightColors, translations, type StudyData, type Translation } from './reader_study.js'

export type Metric = {
  label: string
  value: number | null
  unit?: 'percent' | 'seconds' | 'bytes'
  detail?: string
}
export type MetricGroup = { title: string; description: string; metrics: Metric[] }
export type TranslationCoverage = {
  code: Translation
  name: string
  bookWords?: Record<string, number>
  counts: Record<string, number[]>
  exceptions: Record<string, number[]>
  metrics: Metric[]
}
export type DashboardLibrary = {
  translations: TranslationCoverage[]
  groups: MetricGroup[]
  namesUpdatedAt: string | null
  namesAvailable: boolean
}
export const wordCount = (text: string) =>
  text.trim().match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0
export const plainText = (html: string) =>
  html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|#160);/gi, ' ')
    .replace(/&(?:\w+|#\d+|#x[\da-f]+);/gi, ' ')
export const percent = (part: number, total: number) => (total ? (part / total) * 100 : 0)
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

export function studyMetrics(data: StudyData, library: DashboardLibrary) {
  const byTranslation = new Map(library.translations.map((t) => [t.code, t]))
  const canonical = byTranslation.get('kjv')!
  const positions = data.history.filter((visit) => !visit.progressOnly)
  const visited = new Set<string>()
  const completed = new Set<string>()
  const read = new Set<string>()
  const markedByTranslation = new Map<string, Set<number>>()
  for (const h of data.history) {
    const catalog = byTranslation.get(h.translation)
    const count = catalog?.counts[h.book]?.[h.chapter - 1]
    if (!count) continue
    const key = `${h.book}:${h.chapter}`
    if (!h.progressOnly) visited.add(key)
    const numbers = catalog!.exceptions[key] ?? Array.from({ length: count }, (_, i) => i + 1)
    const marked = markedByTranslation.get(`${h.translation}:${key}`) ?? new Set<number>()
    for (const verse of h.completed) if (numbers.includes(verse)) marked.add(verse)
    markedByTranslation.set(`${h.translation}:${key}`, marked)
    if (numbers.every((v) => marked.has(v))) completed.add(key)
    for (const verse of marked)
      if (verse <= (canonical.counts[h.book]?.[h.chapter - 1] ?? 0)) read.add(`${key}:${verse}`)
  }
  const coverage = bookCatalog.map((book, index) => {
    const total = sum(canonical.counts[book.id] ?? [])
    const prefix = `${book.id}:`
    const verses = [...read].filter((key) => key.startsWith(prefix)).length
    return {
      ...book,
      testament: index < 39 ? 'old' : 'new',
      total,
      verses,
      visited: [...visited].filter((key) => key.startsWith(prefix)).length,
      completed: [...completed].filter((key) => key.startsWith(prefix)).length,
      percent: percent(verses, total),
    }
  })
  const annotations = data.annotations
  const notes = annotations.filter((a) => a.note.trim())
  const answered = data.questions.filter((q) => q.answers.length)
  const answers = data.questions.flatMap((q) => q.answers)
  const annotatedVerses = new Set<string>()
  for (const a of annotations)
    for (let v = a.start; v <= a.end; v++) annotatedVerses.add(`${a.book}:${a.chapter}:${v}`)
  const chains = data.chains.filter((chain) => chain.links.length)
  const assignedTags = [
    ...annotations,
    ...data.questions,
    ...chains,
    ...chains.flatMap((chain) => chain.links),
  ].flatMap((item) => item.tags ?? [])
  const usedTags = new Set(assignedTags)
  const usedSets = new Set(annotations.map((a) => a.set))
  const noteWords = sum(notes.map((a) => wordCount(a.note)))
  const sermonWords = sum(data.sermons.map((s) => wordCount(plainText(s.html))))
  const questionWords = sum(data.questions.map((q) => wordCount(q.question)))
  const answerWords = sum(answers.map((a) => wordCount(a.text)))
  const chapters = sum(coverage.map((b) => b.chapters))
  const verses = sum(coverage.map((b) => b.total))
  const notebookWords = sum(data.notebook.map((n) => wordCount(n.text)))
  const totalWords = notebookWords + noteWords + sermonWords + questionWords + answerWords
  const metrics = (values: [string, number, Metric['unit']?][]): Metric[] =>
    values.map(([label, value, unit]) => ({ label, value, ...(unit ? { unit } : {}) }))
  const groups: MetricGroup[] = [
    {
      title: 'Reading progress',
      description:
        'Current saved progress, across translations. A chapter is complete when all its verses are marked in at least one translation. Verse coverage uses unique KJV verse positions.',
      metrics: metrics([
        ['Books opened', coverage.filter((b) => b.visited).length],
        ['Books with marked verses', coverage.filter((b) => b.verses).length],
        ['Books completed', coverage.filter((b) => b.completed === b.chapters).length],
        ['Books not opened', coverage.filter((b) => !b.visited).length],
        ['Chapters opened', visited.size],
        ['Chapters completed', completed.size],
        ['Chapters remaining', chapters - completed.size],
        ['Chapter completion', percent(completed.size, chapters), 'percent'],
        ['Verses marked read', read.size],
        ['Verses remaining', verses - read.size],
        ['Verse coverage', percent(read.size, verses), 'percent'],
        ['Translations opened', new Set(positions.map((h) => h.translation)).size],
        ['Saved chapter / translation positions', positions.length],
      ]),
    },
    ...['old', 'new'].map((testament) => {
      const books = coverage.filter((b) => b.testament === testament)
      const marked = sum(books.map((b) => b.verses))
      const total = sum(books.map((b) => b.total))
      return {
        title: testament === 'old' ? 'Old Testament' : 'New Testament',
        description: 'Saved progress within this testament.',
        metrics: metrics([
          ['Books opened', books.filter((b) => b.visited).length],
          ['Books completed', books.filter((b) => b.completed === b.chapters).length],
          ['Chapters opened', sum(books.map((b) => b.visited))],
          ['Chapters completed', sum(books.map((b) => b.completed))],
          ['Verses marked read', marked],
          ['Verse coverage', percent(marked, total), 'percent'],
        ]),
      }
    }),
    {
      title: 'Annotations & notes',
      description:
        'Current notebook contents. Overlapping annotations count once in unique verse coverage.',
      metrics: metrics([
        ['Annotations', annotations.length],
        ['Notes', notes.length],
        ['Highlights', annotations.filter((a) => a.color).length],
        ['Underlines', annotations.filter((a) => a.underline).length],
        ['Tagged annotations', annotations.filter((a) => a.tags.length).length],
        ['Untagged annotations', annotations.filter((a) => !a.tags.length).length],
        ['Annotated verse positions', annotatedVerses.size],
        ['Annotated books', new Set(annotations.map((a) => a.book)).size],
        ['Annotated chapters', new Set(annotations.map((a) => `${a.book}:${a.chapter}`)).size],
        ['Note words', noteWords],
        ['Average words per note', notes.length ? noteWords / notes.length : 0],
        ['Annotation sets', data.sets.length],
        ['Sets in use', usedSets.size],
        ['Empty sets', data.sets.length - usedSets.size],
        ['Tags', data.tags.length],
        ['Tags in use', usedTags.size],
        ['Unused tags', data.tags.length - usedTags.size],
        ['Tag assignments', assignedTags.length],
      ]),
    },
    {
      title: 'Questions & answers',
      description:
        'An answered question has at least one saved answer; this does not imply correctness or resolution.',
      metrics: metrics([
        ['Questions', data.questions.length],
        ['Answered questions', answered.length],
        ['Unanswered questions', data.questions.length - answered.length],
        ['Answer coverage', percent(answered.length, data.questions.length), 'percent'],
        ['Answers', answers.length],
        [
          'Questions with multiple answers',
          data.questions.filter((q) => q.answers.length > 1).length,
        ],
        [
          'Average answers per question',
          data.questions.length ? answers.length / data.questions.length : 0,
        ],
        ['Question words', questionWords],
        ['Answer words', answerWords],
        [
          'Question books',
          new Set(data.questions.flatMap((q) => ('book' in q ? [q.book] : []))).size,
        ],
      ]),
    },
    {
      title: 'Sermon notebook & writing',
      description:
        'Word counts exclude HTML markup and quoted Scripture in annotations. Blank drafts are counted separately.',
      metrics: metrics([
        ['Standalone notes', data.notebook.length],
        ['Words in standalone notes', notebookWords],
        ['Sermon notes', data.sermons.length],
        ['Sermons with content', data.sermons.filter((s) => wordCount(plainText(s.html))).length],
        ['Blank sermon drafts', data.sermons.filter((s) => !wordCount(plainText(s.html))).length],
        [
          'Named speakers',
          new Set(data.sermons.map((s) => s.speaker.trim().toLowerCase()).filter(Boolean)).size,
        ],
        ['Dated sermons', data.sermons.filter((s) => s.date).length],
        ['Sermon words', sermonWords],
        ['Average words per sermon', data.sermons.length ? sermonWords / data.sermons.length : 0],
        ['Total written words', totalWords],
        [
          'Saved study records',
          data.notebook.length +
            annotations.length +
            data.questions.length +
            answers.length +
            data.sermons.length,
        ],
        ['Notebook JSON size', new TextEncoder().encode(JSON.stringify(data)).length, 'bytes'],
      ]),
    },
  ]
  const translationProgress = translations.map((t) => {
    const rows = positions.filter((h) => h.translation === t.code)
    const catalog = byTranslation.get(t.code)
    const total = sum(Object.values(catalog?.counts ?? {}).flat())
    const marked = [...markedByTranslation]
      .filter(([key]) => key.startsWith(`${t.code}:`))
      .reduce((n, [, set]) => n + set.size, 0)
    return {
      ...t,
      opened: new Set(rows.map((h) => `${h.book}:${h.chapter}`)).size,
      verses: marked,
      total,
      percent: percent(marked, total),
      annotations: annotations.filter((a) => a.translation === t.code).length,
    }
  })
  return {
    groups,
    coverage,
    translationProgress,
    sets: data.sets.map((label) => ({
      label,
      value: annotations.filter((a) => a.set === label).length,
    })),
    tags: data.tags
      .map((t) => ({
        label: t.name,
        value: annotations.filter((a) => a.tags.includes(t.name)).length,
      }))
      .sort((a, b) => b.value - a.value),
    colors: Object.keys(highlightColors).map((label) => ({
      label,
      value: annotations.filter((a) => a.color === label).length,
    })),
    recent: positions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    unanswered: [...data.questions]
      .filter((q) => !q.answers.length)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 5),
  }
}
