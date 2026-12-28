import { validChains, type LinkChain } from './study_links.js'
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
  { id: 'threads', label: 'Cross-references' },
  { id: 'interlinear', label: 'Interlinear' },
  { id: 'resources', label: 'Online resources' },
  { id: 'sermons', label: 'Sermon notes' },
  { id: 'qa', label: 'Notebook' },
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
  readingPace: number
  autoMarkVerses: boolean
  autoMark: boolean
  continuous: boolean
  hiddenTabs: ReaderPanelTab[]
}
export function readingDuration(words: number, pace: number) {
  const minutes = Math.max(1, Math.ceil(words / pace))
  if (minutes < 60) return minutes + ' min'
  return Math.floor(minutes / 60) + ' hr' + (minutes % 60 ? ' ' + (minutes % 60) + ' min' : '')
}

export const readingPaces = [100, 150, 200, 250, 300]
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
  readingPace: 200,
  autoMarkVerses: false,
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
export type NotebookSource = { title: string; href: string }
export type StudyQuestion = (QuestionPassage | { source: NotebookSource }) & {
  id: string
  question: string
  tags?: string[]
  color?: Highlight | ''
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
  // Explicit clears and subsequent re-marks, independent of the last reading position.
  markChanges?: Record<number, { read: boolean; at: string }>
  // A manual entry has no in-app reading position until the chapter is opened.
  progressOnly?: boolean
  updatedAt: string
}
export type ReadingTarget = Pick<ReadingVisit, 'book' | 'chapter' | 'translation' | 'endVerse'> & {
  verse?: number
}
export type ReadingItem = ReadingTarget & {
  kind: 'bookmark' | 'queue'
  id: string
  label: string
  order: number
  updatedAt: string
}

export const readingId = (kind: ReadingItem['kind'], target: ReadingTarget) =>
  [
    kind,
    target.translation,
    target.book,
    target.chapter,
    target.verse ?? 0,
    target.endVerse ?? 0,
  ].join(':')

export type NotebookNote = {
  quote?: string
  id: string
  title: string
  text: string
  tags: string[]
  color: Highlight | ''
  source: NotebookSource
  updatedAt: string
}

export type StudyData = {
  schema: 1
  deletedPages?: { id: string; updatedAt: string }[]
  chains: LinkChain[]
  notebook: NotebookNote[]
  preferences: ReaderPreferences
  sets: string[]
  activeSet: string
  tags: { name: string; color: string }[]
  annotations: Annotation[]
  questions: StudyQuestion[]
  sermons: Sermon[]
  readingItems: ReadingItem[]
  history: ReadingVisit[]
}
export const emptyStudy = (): StudyData => ({
  schema: 1,
  chains: [],
  notebook: [],
  preferences: { ...defaultPreferences },
  sets: ['Study', 'Church', 'Home Group', 'Personal'],
  activeSet: 'Study',
  tags: [],
  annotations: [],
  questions: [],
  sermons: [],
  readingItems: [],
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

export function changeStudyTag(
  data: StudyData,
  oldName: string,
  newName: string | null,
  updatedAt: string
): StudyData {
  const existing = data.tags.find(
    (tag) => tag.name !== oldName && tag.name.toLowerCase() === newName?.toLowerCase()
  )
  const name = existing?.name ?? newName
  function update<T extends { tags?: string[] }>(item: T): T {
    if (!item.tags?.includes(oldName)) return item
    const tags = item.tags.flatMap((tag) => (tag !== oldName ? [tag] : name ? [name] : []))
    return { ...item, tags: [...new Set(tags)], ...('updatedAt' in item && { updatedAt }) }
  }
  return {
    ...data,
    tags: data.tags.flatMap((tag) =>
      tag.name !== oldName ? [tag] : name && !existing ? [{ ...tag, name }] : []
    ),
    annotations: data.annotations.map(update),
    questions: data.questions.map(update),
    chains: data.chains.map((chain) => {
      const links = chain.links.map(update)
      return links.some((link, i) => link !== chain.links[i])
        ? { ...update(chain), links, updatedAt }
        : update(chain)
    }),
  }
}

/** Reject the entire import before writing; never partially replace personal data. */
export const studyLimits = { sets: 100, tags: 1000, perNote: 100, html: 1000000 }
// Legacy local workspaces may exceed the creation limit. Keep them readable
// while the owner exports or combines sets, without permitting further growth.
export function parseStudyBackup(
  value: unknown,
  maxSets = studyLimits.sets,
  validateOnly = false
): StudyData {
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
  const p: Record<string, unknown> = {
    hiddenTabs: [],
    readingPace: defaultPreferences.readingPace,
    autoMarkVerses: defaultPreferences.autoMarkVerses,
    ...value.preferences,
  }
  if (
    !list(p.hiddenTabs, readerPanelTabs.length + 1) ||
    !p.hiddenTabs.every(
      (id) => id === 'annotations' || readerPanelTabs.some((tab) => tab.id === id)
    )
  )
    return fail()
  // Older readers had a separate Annotations tab. Notebook now hosts both tools.
  p.hiddenTabs = p.hiddenTabs.filter((id) => id !== 'annotations')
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
    typeof p.readingPace !== 'number' ||
    !readingPaces.includes(p.readingPace) ||
    !num(p.fontSize, 14, 42) ||
    !num(p.lineHeight, 1, 2.5) ||
    !num(p.letterSpacing, 0, 0.2) ||
    !num(p.wordSpacing, 0, 0.5) ||
    !integer(p.barLines, 1, 5) ||
    !num(p.barOpacity, 0.05, 0.8) ||
    !color(p.barColor) ||
    ![p.background, p.text].every((c) => c === '' || color(c)) ||
    typeof p.autoMarkVerses !== 'boolean' ||
    typeof p.autoMark !== 'boolean' ||
    typeof p.continuous !== 'boolean'
  )
    return fail()
  if (
    !list(value.sets, maxSets) ||
    !value.sets.length ||
    !value.sets.every((s) => str(s, 60) && s.trim() === s && s.length > 0) ||
    new Set(value.sets).size !== value.sets.length ||
    !value.sets.includes(value.activeSet)
  )
    return fail()
  if (
    !list(value.tags, studyLimits.tags) ||
    !value.tags.every(
      (t) => obj(t) && str(t.name, 60) && t.name.trim().length > 0 && color(t.color)
    )
  )
    return fail()
  const validPassage = (v: Record<string, unknown>) => {
    const b = bookCatalog.find((book) => book.id === v.book)
    return b && integer(v.chapter, 1, b.chapters) && isTranslation(v.translation)
  }
  const readingItems = value.readingItems === undefined ? [] : value.readingItems
  if (
    !list(readingItems, 50000) ||
    !readingItems.every(
      (item) =>
        obj(item) &&
        validPassage(item) &&
        (item.kind === 'bookmark' || item.kind === 'queue') &&
        (item.verse === undefined || integer(item.verse, 1, 200)) &&
        (item.endVerse === undefined || integer(item.endVerse, Number(item.verse) + 1, 200)) &&
        item.id === readingId(item.kind, item as ReadingItem) &&
        str(item.label, 100) &&
        integer(item.order, 0, Number.MAX_SAFE_INTEGER) &&
        date(item.updatedAt)
    ) ||
    new Set(readingItems.map((item) => (item as ReadingItem).id)).size !== readingItems.length
  )
    return fail()
  // Older schema-1 backups remain compatible with the global notebook.
  const deleted = value.deletedPages ?? []
  if (
    !list(deleted, 50000) ||
    !deleted.every((record) => obj(record) && str(record.id, 100) && date(record.updatedAt))
  )
    return fail()
  const validSource = (source: unknown) =>
    obj(source) &&
    str(source.title, 300) &&
    str(source.href, 2000) &&
    /^\/(?!\/)[^\s\\]*$/.test(source.href)
  const chains = value.chains === undefined ? [] : value.chains
  const notebook = value.notebook === undefined ? [] : value.notebook
  if (
    !list(notebook, 50000) ||
    !notebook.every(
      (note) =>
        obj(note) &&
        str(note.id, 100) &&
        note.id &&
        str(note.title, 300) &&
        str(note.text, 100000) &&
        (note.quote === undefined || str(note.quote, 100000)) &&
        (note.color === '' || Object.hasOwn(highlightColors, String(note.color))) &&
        list(note.tags, studyLimits.perNote) &&
        note.tags.every((tag) => str(tag, 60) && tag.trim().length > 0) &&
        validSource(note.source) &&
        date(note.updatedAt)
    ) ||
    new Set(notebook.map((note) => (note as NotebookNote).id)).size !== notebook.length
  )
    return fail()
  const tagNames = new Set((value.tags as StudyData['tags']).map((tag) => tag.name))
  const validTags = (tags: unknown) =>
    list(tags, studyLimits.perNote) &&
    tags.every((tag) => typeof tag === 'string' && tagNames.has(tag))
  if (!validChains(chains, validTags)) return fail()
  // Schema-1 notebooks created before Q&A have no questions collection.
  const questions = value.questions === undefined ? [] : value.questions
  if (
    !list(questions, 50000) ||
    !questions.every(
      (q) =>
        obj(q) &&
        str(q.id, 100) &&
        q.id &&
        ('book' in q
          ? validPassage(q) &&
            integer(q.start, 1, 200) &&
            integer(q.end, Number(q.start), 200) &&
            str(q.quote, 100000)
          : validSource(q.source)) &&
        (q.color === undefined ||
          q.color === '' ||
          (typeof q.color === 'string' && Object.hasOwn(highlightColors, q.color))) &&
        (q.tags === undefined || validTags(q.tags)) &&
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
        validTags(a.tags)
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
        str(s.html, studyLimits.html) &&
        date(s.updatedAt)
    )
  )
    return fail()
  if (
    !list(
      value.history,
      translations.length * bookCatalog.reduce((sum, b) => sum + b.chapters, 0)
    ) ||
    !value.history.every(
      (h) =>
        obj(h) &&
        validPassage(h) &&
        integer(h.verse, 1, 200) &&
        (h.endVerse === undefined || integer(h.endVerse, Number(h.verse), 200)) &&
        date(h.updatedAt) &&
        (h.progressOnly === undefined || typeof h.progressOnly === 'boolean') &&
        (h.studyProgress === undefined || typeof h.studyProgress === 'boolean') &&
        (h.markChanges === undefined ||
          (obj(h.markChanges) &&
            Object.entries(h.markChanges).every(
              ([key, v]) =>
                String(Number(key)) === key &&
                integer(Number(key), 1, 200) &&
                obj(v) &&
                typeof v.read === 'boolean' &&
                date(v.at)
            ))) &&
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
  if (validateOnly) return value as StudyData
  // JSON roundtrip strips prototypes; the explicit preference keys prevent style injection.
  const data = JSON.parse(
    JSON.stringify({ ...value, readingItems, notebook, questions, chains })
  ) as StudyData
  data.preferences = Object.fromEntries(
    Object.keys(defaultPreferences).map((key) => [key, p[key]])
  ) as ReaderPreferences
  return data
}

// Store exceptions only. The common case of marking a chapter read still
// has the same backup footprint as earlier schema-1 releases.
export function progressChanges(
  existing: ReadingVisit | undefined,
  verses: number[],
  read: boolean,
  at: string
) {
  if (!existing?.markChanges && read) return {}
  const changes = { ...existing?.markChanges }
  for (const verse of verses) {
    if (!read || changes[verse]?.read === false) changes[verse] = { read, at }
  }
  return Object.keys(changes).length ? { markChanges: changes } : {}
}
export type ReadVerse = Pick<ReadingVisit, 'book' | 'chapter' | 'verse'>

/** Add a batch of verse marks without changing existing reading positions or visit times. */
export function withOutsideReading(
  data: StudyData,
  translation: Translation,
  verses: ReadVerse[],
  updatedAt: string
): StudyData {
  const additions = new Map<string, ReadingVisit>()
  for (const { book, chapter, verse } of verses) {
    const key = `${book}:${chapter}`
    const entry = additions.get(key)
    if (entry) {
      if (!entry.completed.includes(verse)) entry.completed.push(verse)
      continue
    }
    additions.set(key, {
      book,
      chapter,
      translation,
      verse,
      completed: [verse],
      progressOnly: true,
      updatedAt,
    })
  }
  const history = data.history.map((visit) => {
    if (visit.translation !== translation) return visit
    const key = `${visit.book}:${visit.chapter}`
    const entry = additions.get(key)
    if (!entry) return visit
    additions.delete(key)
    return {
      ...visit,
      ...progressChanges(visit, entry.completed, true, updatedAt),
      completed: [...new Set([...visit.completed, ...entry.completed])],
    }
  })
  return { ...data, history: [...history, ...additions.values()] }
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
  const deletedPages = merge(current.deletedPages ?? [], incoming.deletedPages ?? [])
  const deleted = new Map(deletedPages.map((record) => [record.id, record.updatedAt]))
  const history = new Map(
    current.history.map((h) => [`${h.translation}:${h.book}:${h.chapter}`, h])
  )
  for (const h of incoming.history) {
    const key = `${h.translation}:${h.book}:${h.chapter}`
    const existing = history.get(key)
    if (!existing) {
      history.set(key, h)
      continue
    }
    // An actual visit always takes precedence over a manual progress entry.
    const keepExisting =
      Boolean(existing.progressOnly) === Boolean(h.progressOnly)
        ? existing.updatedAt > h.updatedAt
        : !existing.progressOnly
    const changes = { ...existing.markChanges }
    for (const [n, change] of Object.entries(h.markChanges ?? {})) {
      const before = changes[Number(n)]
      if (
        !before ||
        Date.parse(change.at) > Date.parse(before.at) ||
        (Date.parse(change.at) === Date.parse(before.at) && !change.read)
      )
        changes[Number(n)] = change
    }
    const completed = new Set([...existing.completed, ...h.completed])
    for (const [n, change] of Object.entries(changes)) {
      if (change.read) completed.add(Number(n))
      else completed.delete(Number(n))
    }
    history.set(key, {
      ...(keepExisting ? existing : h),
      ...(Object.keys(changes).length ? { markChanges: changes, studyProgress: true } : {}),
      completed: [...completed],
    })
  }
  const tags = [...current.tags]
  const names = new Map(tags.map((t) => [t.name.toLowerCase(), t.name]))
  for (const tag of incoming.tags)
    if (!names.has(tag.name.toLowerCase())) {
      tags.push(tag)
      names.set(tag.name.toLowerCase(), tag.name)
    }
  function canonicalTags(item: { tags?: string[] }) {
    return item.tags ? { tags: item.tags.map((t) => names.get(t.toLowerCase())!) } : {}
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
    chains: merge(current.chains, incoming.chains).map((chain) => ({
      ...chain,
      ...canonicalTags(chain),
      links: chain.links.map((link) => ({ ...link, ...canonicalTags(link) })),
    })),
    readingItems: merge(current.readingItems, incoming.readingItems),
    ...(deletedPages.length ? { deletedPages } : {}),
    notebook: merge(current.notebook, incoming.notebook).filter(
      (note) => !deleted.has(note.id) || note.updatedAt > deleted.get(note.id)!
    ),
    sermons: merge(current.sermons, incoming.sermons),
    questions: merge(current.questions, incoming.questions).map((question) => ({
      ...question,
      ...canonicalTags(question),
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
