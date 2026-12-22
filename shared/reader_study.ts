import { bookCatalog } from './bible_catalog.js'
import { thiagobodrukTranslations } from './thiagobodruk_translations.js'

export const translations = [
  { code: 'kjv', name: 'King James Version' },
  { code: 'web', name: 'World English Bible' },
  { code: 'asv', name: 'American Standard Version' },
  { code: 'bsb', name: 'Berean Standard Bible' },
  { code: 'webbe', name: 'World English Bible (British)' },
  { code: 'bbe', name: 'Bible in Basic English' },
  { code: 'lsv', name: 'Literal Standard Version' },
  { code: 'ylt', name: 'Young’s Literal Translation' },
  { code: 'darby', name: 'Darby Bible' },
  ...thiagobodrukTranslations,
] as const
export type Translation = (typeof translations)[number]['code']
export const translationSourceUrl = (code: Translation) => {
  const imported = thiagobodrukTranslations.find((entry) => entry.code === code)
  return imported
    ? `https://github.com/thiagobodruk/bible/blob/4c8b8a4a7bd75fee381e1b55523b152191d6a1a5/json/${imported.sourceCode}.json`
    : code === 'kjv'
      ? 'https://github.com/aruljohn/Bible-kjv'
      : 'https://github.com/DaveWyborn/scripture-scribbles'
}
export const highlightColors = {
  yellow: '#f5d66f',
  green: '#a9d4a1',
  blue: '#a3c8ed',
  purple: '#c9b5e7',
  orange: '#efbb8d',
  pink: '#edb5ce',
}
export type Highlight = keyof typeof highlightColors
// Palette values adapted from Scripture Scribbles css/themes.css (MIT).
export const readerThemes = [
  { id: 'app', name: 'Match app', background: '', text: '' },
  { id: 'paper', name: 'Paper', background: '#f8f4ee', text: '#2c2820' },
  { id: 'deep-ink', name: 'Deep ink', background: '#14110e', text: '#e8e1d2' },
  { id: 'clean', name: 'Clean', background: '#ffffff', text: '#141418' },
  { id: 'slate', name: 'Slate', background: '#333333', text: '#e8e8e8' },
  { id: 'warm-dark', name: 'Warm dark', background: '#201a14', text: '#f0e4ce' },
  { id: 'dyslexia-light', name: 'Dyslexia light', background: '#fff8f0', text: '#1a1a1a' },
  { id: 'dyslexia-dark', name: 'Dyslexia dark', background: '#1a1a2e', text: '#fffacd' },
  {
    id: 'high-contrast-light',
    name: 'High contrast light',
    background: '#ffffff',
    text: '#000000',
  },
  { id: 'high-contrast-dark', name: 'High contrast dark', background: '#000000', text: '#ffffff' },
]
export const readerPanelTabs = [
  { id: 'analysis', label: 'Analysis' },
  { id: 'explainer', label: 'Explainer' },
  { id: 'threads', label: 'Threads' },
  { id: 'interlinear', label: 'Interlinear' },
  { id: 'resources', label: 'Online resources' },
  { id: 'sermons', label: 'Sermon notes' },
  { id: 'qa', label: 'Q&A' },
  { id: 'annotations', label: 'Annotations' },
] as const
export type ReaderPanelTab = (typeof readerPanelTabs)[number]['id']
export type ReaderPreferences = {
  mode: 'verse' | 'fluid' | 'passage'
  numbers: 'superscript' | 'margin' | 'hidden'
  font: 'serif' | 'system' | 'atkinson' | 'opendyslexic'
  fontSize: number
  lineHeight: number
  letterSpacing: number
  wordSpacing: number
  theme: string
  background: string
  text: string
  annotations: 'full' | 'subtle' | 'hidden'
  readingBar: 'off' | 'highlight' | 'ruler' | 'focus'
  barLines: number
  barOpacity: number
  barColor: string
  autoMark: boolean
  continuous: boolean
  hiddenTabs: ReaderPanelTab[]
}
export const defaultPreferences: ReaderPreferences = {
  mode: 'verse',
  numbers: 'superscript',
  font: 'serif',
  fontSize: 19,
  lineHeight: 1.95,
  letterSpacing: 0,
  wordSpacing: 0,
  theme: 'app',
  background: '',
  text: '',
  annotations: 'full',
  readingBar: 'off',
  barLines: 2,
  barOpacity: 0.2,
  barColor: '#e6b84a',
  autoMark: false,
  continuous: false,
  hiddenTabs: [],
}
export type Annotation = {
  id: string
  book: string
  chapter: number
  start: number
  end: number
  translation: Translation
  set: string
  color: Highlight | ''
  underline: boolean
  note: string
  tags: string[]
  quote: string
  updatedAt: string
}
export type Sermon = {
  id: string
  title: string
  speaker: string
  date: string
  html: string
  updatedAt: string
}
export type StudyAnswer = {
  id: string
  text: string
  updatedAt: string
}
export type QuestionPassage = {
  book: string
  chapter: number
  start: number
  end: number
  translation: Translation
  quote: string
}
export type SelectedPassage = QuestionPassage & { numbers: number[] }
export type StudyQuestion = QuestionPassage & {
  id: string
  question: string
  answers: StudyAnswer[]
  updatedAt: string
}
export type ReadingVisit = {
  book: string
  chapter: number
  translation: Translation
  verse: number
  endVerse?: number
  completed: number[]
  studyProgress?: boolean
  updatedAt: string
}
export type NotebookPage = {
  id: string
  title: string
  text: string
  tags: string[]
  color: Highlight | ''
  source: { title: string; href: string }
  updatedAt: string
}

export type StudyData = {
  schema: 1
  notebook: NotebookPage[]
  preferences: ReaderPreferences
  sets: string[]
  activeSet: string
  tags: { name: string; color: string }[]
  annotations: Annotation[]
  questions: StudyQuestion[]
  sermons: Sermon[]
  history: ReadingVisit[]
}
export const emptyStudy = (): StudyData => ({
  schema: 1,
  notebook: [],
  preferences: { ...defaultPreferences },
  sets: ['Study', 'Church', 'Home Group', 'Personal'],
  activeSet: 'Study',
  tags: [],
  annotations: [],
  questions: [],
  sermons: [],
  history: [],
})
export const isTranslation = (value: unknown): value is Translation =>
  translations.some((t) => t.code === value)
export const passageUrl = (
  book: string,
  chapter: number,
  translation: Translation | 'esv',
  verse?: number,
  end?: number
) =>
  `/bible?book=${encodeURIComponent(book)}&chapter=${chapter}&translation=${translation}${verse ? `&verse=${verse}${end ? `&endVerse=${end}` : ''}#verse-${verse}` : ''}`
export const passageLabel = (book: string, chapter: number, start?: number, end?: number) =>
  `${bookCatalog.find((b) => b.id === book)?.name ?? book} ${chapter}${start ? `:${start}${end && end !== start ? `–${end}` : ''}` : ''}`

/** Reject the entire import before writing; never partially replace personal data. */
export function parseStudyBackup(value: unknown): StudyData {
  const fail = () => {
    throw new Error('This is not a valid Bible study backup (schema 1). Nothing was imported.')
  }
  const obj = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === 'object' && !Array.isArray(v)
  const str = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length <= max
  const num = (v: unknown, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
  const integer = (v: unknown, min: number, max: number) => num(v, min, max) && Number.isInteger(v)
  const color = (v: unknown) => typeof v === 'string' && /^#[\da-f]{6}$/i.test(v)
  const date = (v: unknown) => str(v, 40) && Number.isFinite(Date.parse(v))
  const list = (v: unknown, max: number): v is unknown[] => Array.isArray(v) && v.length <= max
  if (!obj(value) || value.schema !== 1 || !obj(value.preferences)) return fail()
  const p: Record<string, unknown> = { hiddenTabs: [], ...value.preferences }
  if (
    !list(p.hiddenTabs, readerPanelTabs.length) ||
    !p.hiddenTabs.every((id) => readerPanelTabs.some((tab) => tab.id === id))
  )
    return fail()
  for (const [key, options] of Object.entries({
    mode: ['verse', 'fluid', 'passage'],
    numbers: ['superscript', 'margin', 'hidden'],
    font: ['serif', 'system', 'atkinson', 'opendyslexic'],
    annotations: ['full', 'subtle', 'hidden'],
    readingBar: ['off', 'highlight', 'ruler', 'focus'],
    theme: [...readerThemes.map((t) => t.id), 'custom'],
  })) {
    if (!options.includes(String(p[key]))) return fail()
  }
  if (
    !num(p.fontSize, 14, 42) ||
    !num(p.lineHeight, 1, 2.5) ||
    !num(p.letterSpacing, 0, 0.2) ||
    !num(p.wordSpacing, 0, 0.5) ||
    !integer(p.barLines, 1, 5) ||
    !num(p.barOpacity, 0.05, 0.8) ||
    !color(p.barColor) ||
    ![p.background, p.text].every((c) => c === '' || color(c)) ||
    typeof p.autoMark !== 'boolean' ||
    typeof p.continuous !== 'boolean'
  )
    return fail()
  if (
    !list(value.sets, 100) ||
    !value.sets.length ||
    !value.sets.every((s) => str(s, 60) && s.trim() === s && s.length > 0) ||
    new Set(value.sets).size !== value.sets.length ||
    !value.sets.includes(value.activeSet)
  )
    return fail()
  if (
    !list(value.tags, 1000) ||
    !value.tags.every(
      (t) => obj(t) && str(t.name, 60) && t.name.trim().length > 0 && color(t.color)
    )
  )
    return fail()
  const validPassage = (v: Record<string, unknown>) => {
    const b = bookCatalog.find((book) => book.id === v.book)
    return b && integer(v.chapter, 1, b.chapters) && isTranslation(v.translation)
  }
  // Older schema-1 backups remain compatible with the global notebook.
  const notebook = value.notebook === undefined ? [] : value.notebook
  if (
    !list(notebook, 50000) ||
    !notebook.every(
      (page) =>
        obj(page) &&
        str(page.id, 100) &&
        page.id &&
        str(page.title, 300) &&
        str(page.text, 100000) &&
        (page.color === '' || Object.hasOwn(highlightColors, String(page.color))) &&
        list(page.tags, 100) &&
        page.tags.every((tag) => str(tag, 60) && tag.trim().length > 0) &&
        obj(page.source) &&
        str(page.source.title, 300) &&
        str(page.source.href, 2000) &&
        /^\/(?!\/)[^\s\\]*$/.test(page.source.href) &&
        date(page.updatedAt)
    ) ||
    new Set(notebook.map((page) => (page as NotebookPage).id)).size !== notebook.length
  )
    return fail()
  // Schema-1 notebooks created before Q&A have no questions collection.
  const questions = value.questions === undefined ? [] : value.questions
  if (
    !list(questions, 50000) ||
    !questions.every(
      (q) =>
        obj(q) &&
        str(q.id, 100) &&
        q.id &&
        validPassage(q) &&
        integer(q.start, 1, 200) &&
        integer(q.end, Number(q.start), 200) &&
        str(q.quote, 100000) &&
        str(q.question, 100000) &&
        q.question.trim().length > 0 &&
        date(q.updatedAt) &&
        list(q.answers, 10000) &&
        q.answers.every(
          (a) =>
            obj(a) &&
            str(a.id, 100) &&
            a.id &&
            str(a.text, 100000) &&
            a.text.trim().length > 0 &&
            date(a.updatedAt)
        ) &&
        new Set(q.answers.map((a) => (a as StudyAnswer).id)).size === q.answers.length
    ) ||
    new Set(questions.map((q) => (q as StudyQuestion).id)).size !== questions.length
  )
    return fail()
  if (
    !list(value.annotations, 50000) ||
    !value.annotations.every(
      (a) =>
        obj(a) &&
        str(a.id, 100) &&
        a.id &&
        validPassage(a) &&
        integer(a.start, 1, 200) &&
        integer(a.end, Number(a.start), 200) &&
        (value.sets as unknown[]).includes(a.set) &&
        (a.color === '' || Object.hasOwn(highlightColors, String(a.color))) &&
        typeof a.underline === 'boolean' &&
        str(a.note, 100000) &&
        str(a.quote, 100000) &&
        date(a.updatedAt) &&
        list(a.tags, 100) &&
        a.tags.every((t) => (value.tags as { name: string }[]).some((tag) => tag.name === t))
    )
  )
    return fail()
  if (
    !list(value.sermons, 10000) ||
    !value.sermons.every(
      (s) =>
        obj(s) &&
        str(s.id, 100) &&
        s.id &&
        str(s.title, 300) &&
        str(s.speaker, 200) &&
        str(s.date, 10) &&
        (s.date === '' || /^\d{4}-\d{2}-\d{2}$/.test(s.date)) &&
        str(s.html, 1000000) &&
        date(s.updatedAt)
    )
  )
    return fail()
  if (
    !list(value.history, 11000) ||
    !value.history.every(
      (h) =>
        obj(h) &&
        validPassage(h) &&
        integer(h.verse, 1, 200) &&
        (h.endVerse === undefined || integer(h.endVerse, Number(h.verse), 200)) &&
        date(h.updatedAt) &&
        (h.studyProgress === undefined || typeof h.studyProgress === 'boolean') &&
        list(h.completed, 200) &&
        h.completed.every((n) => integer(n, 1, 200))
    )
  )
    return fail()
  for (const collection of [value.annotations, value.sermons])
    if (new Set(collection.map((v) => (v as { id: string }).id)).size !== collection.length)
      return fail()
  if (
    new Set(value.tags.map((t) => (t as { name: string }).name.toLowerCase())).size !==
    value.tags.length
  )
    return fail()
  // JSON roundtrip strips prototypes; the explicit preference keys prevent style injection.
  const data = JSON.parse(JSON.stringify(value)) as StudyData
  data.notebook = JSON.parse(JSON.stringify(notebook)) as NotebookPage[]
  data.questions = JSON.parse(JSON.stringify(questions)) as StudyQuestion[]
  data.preferences = Object.fromEntries(
    Object.keys(defaultPreferences).map((key) => [key, p[key]])
  ) as ReaderPreferences
  return data
}

/** Merge a backup without removing current records; newer edits win stable-ID conflicts. */
export function mergeStudyBackup(current: StudyData, incoming: StudyData): StudyData {
  const merge = <T extends { id: string; updatedAt: string }>(a: T[], b: T[]) => {
    const entries = new Map(a.map((item) => [item.id, item]))
    for (const item of b)
      if (!entries.has(item.id) || item.updatedAt > entries.get(item.id)!.updatedAt)
        entries.set(item.id, item)
    return [...entries.values()]
  }
  const history = new Map(
    current.history.map((h) => [`${h.translation}:${h.book}:${h.chapter}`, h])
  )
  for (const h of incoming.history) {
    const key = `${h.translation}:${h.book}:${h.chapter}`
    const existing = history.get(key)
    history.set(
      key,
      existing
        ? {
            ...(existing.updatedAt > h.updatedAt ? existing : h),
            completed: [...new Set([...existing.completed, ...h.completed])],
          }
        : h
    )
  }
  const tags = [...current.tags]
  const names = new Map(tags.map((t) => [t.name.toLowerCase(), t.name]))
  for (const tag of incoming.tags)
    if (!names.has(tag.name.toLowerCase())) {
      tags.push(tag)
      names.set(tag.name.toLowerCase(), tag.name)
    }
  const currentQuestions = new Map(current.questions.map((q) => [q.id, q]))
  const incomingQuestions = new Map(incoming.questions.map((q) => [q.id, q]))
  return {
    ...current,
    sets: [...new Set([...current.sets, ...incoming.sets])],
    tags,
    annotations: merge(
      current.annotations,
      incoming.annotations.map((a) => ({
        ...a,
        tags: a.tags.map((t) => names.get(t.toLowerCase())!),
      }))
    ),
    notebook: merge(current.notebook, incoming.notebook),
    sermons: merge(current.sermons, incoming.sermons),
    questions: merge(current.questions, incoming.questions).map((question) => ({
      ...question,
      answers: merge(
        currentQuestions.get(question.id)?.answers ?? [],
        incomingQuestions.get(question.id)?.answers ?? []
      ),
    })),
    history: [...history.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  }
}

export function passageSections(numbers: number[], starts: number[]): number[][] {
  const sections: number[][] = []
  for (const number of numbers) {
    if (!sections.length || starts.includes(number)) sections.push([])
    sections[sections.length - 1].push(number)
  }
  return sections
}
