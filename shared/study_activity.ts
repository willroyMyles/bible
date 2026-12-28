import type { StudyData } from './reader_study.js'
import type { MetricGroup } from './dashboard.js'

export const tools = {
  dashboard: 'Dashboard',
  bible: 'Bible reader',
  concordance: 'Concordance',
  study_notes: 'Notebook',
  links: 'Links',
  study_plans: 'Study plans',
  devotionals: 'Devotionals',
  reference: 'Topics',
  cross_references: 'Cross references',
  reference_graph: 'Reference graph',
  atlas: 'Study atlas',
  atlas_entry: 'Atlas entries',
  timeline: 'Bible timeline',
  family_tree: 'Family tree',
  names: 'Names',
  name_entry: 'Name entries',
} as const
export type StudyTool = keyof typeof tools
export const eventLabels = {
  views: 'Page views',
  searches: 'Search result views',
  emptySearches: 'Searches with no results',
  sessions: 'Sessions started',
  seconds: 'Active study time',
  chapterVisits: 'Chapter visits',
  localSearches: 'Local searches',
  emptyLocalSearches: 'Local searches with no matches',
  chapterSearches: 'In-chapter searches',
  continuousChaptersLoaded: 'Continuous-reading chapters loaded',
  topicViews: 'Topic selections',
  mapViews: 'Atlas map views',
  timelineViews: 'Timeline views',
  graphViews: 'Reference graph views',
  lookupFailures: 'Passage or word lookup failures',
  versesMarked: 'Verses marked read',
  versesUnmarked: 'Verses unmarked',
  annotationsCreated: 'Annotations created',
  annotationsEdited: 'Annotation edits',
  annotationsDeleted: 'Annotations deleted',
  questionsCreated: 'Questions created',
  questionsEdited: 'Question edits',
  questionsDeleted: 'Questions deleted',
  answersCreated: 'Answers added',
  answersEdited: 'Answer edits',
  answersDeleted: 'Answers deleted',
  sermonsCreated: 'Sermon notes created',
  sermonsEdited: 'Sermon saves',
  sermonsDeleted: 'Sermon notes deleted',
  preferencesChanged: 'Reader preference saves',
  referenceLookups: 'Connection lookups',
  passagePreviews: 'Passage previews',
  wordLookups: 'Word lookups',
  familySelections: 'Family entries selected',
  familyBranches: 'Family branches explored',
  backupExports: 'Study JSON exports initiated',
  markdownExports: 'Markdown exports initiated',
  backupImports: 'Backups merged',
  metricExports: 'Metric exports initiated',
} as const
export type ActivityEvent = keyof typeof eventLabels
export type ActivityCounts = Partial<Record<ActivityEvent, number>>
export type ActivityDay = {
  counts: ActivityCounts
  tools: Partial<Record<StudyTool, { views: number; seconds: number; searches: number }>>
  hours: number[]
}
export type ActivityData = {
  schema: 1
  startedAt: string
  updatedAt: string
  days: Record<string, ActivityDay>
  lastSessionAt: number
  unique: Record<'chapters' | 'words' | 'references' | 'atlas' | 'names' | 'family', string[]>
}
export type ActivityInput = {
  event: ActivityEvent
  count?: number
  tool?: StudyTool
  unique?: { kind: keyof ActivityData['unique']; id: string }
  at?: string
}
export const emptyActivity = (now = new Date()): ActivityData => ({
  schema: 1,
  startedAt: now.toISOString(),
  updatedAt: now.toISOString(),
  days: {},
  lastSessionAt: 0,
  unique: { chapters: [], words: [], references: [], atlas: [], names: [], family: [] },
})
export const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
export function dayOffset(date: Date, offset: number) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + offset)
  return localDay(copy)
}
export function applyActivity(
  data: ActivityData,
  inputs: ActivityInput[],
  now = new Date()
): ActivityData {
  const next = structuredClone(data)
  for (const input of inputs) {
    const at = input.at ? new Date(input.at) : now
    if (!Number.isFinite(at.getTime())) continue
    const count = input.count ?? 1
    if (!Number.isFinite(count) || count <= 0) continue
    const day = (next.days[localDay(at)] ??= { counts: {}, tools: {}, hours: Array(24).fill(0) })
    // A single browser-wide session after 30 minutes without recorded activity, even across tabs.
    if (at.getTime() - next.lastSessionAt >= 30 * 60 * 1000 || next.lastSessionAt === 0)
      day.counts.sessions = (day.counts.sessions ?? 0) + 1
    next.lastSessionAt = Math.max(next.lastSessionAt, at.getTime())
    day.counts[input.event] = (day.counts[input.event] ?? 0) + count
    if (input.tool) {
      const tool = (day.tools[input.tool] ??= { views: 0, seconds: 0, searches: 0 })
      if (input.event === 'views' || input.event === 'seconds' || input.event === 'searches')
        tool[input.event] += count
      if (input.event === 'localSearches') tool.searches += count
    }
    if (input.event === 'seconds') day.hours[at.getHours()] += count
    if (input.unique && !next.unique[input.unique.kind].includes(input.unique.id))
      next.unique[input.unique.kind].push(input.unique.id)
    if (at.toISOString() > next.updatedAt) next.updatedAt = at.toISOString()
  }
  return next
}
export function parseActivity(input: unknown): ActivityData {
  if (!input || typeof input !== 'object') throw new Error('Invalid activity data')
  const data = input as ActivityData
  const object = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v)
  const nonnegative = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
  if (
    data.schema !== 1 ||
    !Number.isFinite(Date.parse(data.startedAt)) ||
    !Number.isFinite(Date.parse(data.updatedAt)) ||
    !nonnegative(data.lastSessionAt) ||
    !object(data.days) ||
    !object(data.unique)
  )
    throw new Error('Invalid activity data')
  for (const [date, day] of Object.entries(data.days)) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !object(day) ||
      !object(day.counts) ||
      !object(day.tools) ||
      !Array.isArray(day.hours) ||
      day.hours.length !== 24 ||
      !day.hours.every(nonnegative)
    )
      throw new Error('Invalid activity day')
    if (
      !Object.entries(day.counts).every(
        ([key, value]) => Object.hasOwn(eventLabels, key) && nonnegative(value)
      )
    )
      throw new Error('Invalid activity counts')
    if (
      !Object.entries(day.tools).every(
        ([key, value]) =>
          Object.hasOwn(tools, key) &&
          object(value) &&
          [value!.views, value!.seconds, value!.searches].every(nonnegative)
      )
    )
      throw new Error('Invalid activity tools')
  }
  for (const key of Object.keys(emptyActivity().unique) as (keyof ActivityData['unique'])[])
    if (
      !Array.isArray(data.unique[key]) ||
      !data.unique[key].every((id) => typeof id === 'string' && id.length <= 200)
    )
      throw new Error('Invalid activity identities')
  return data
}
export function studyChanges(before: StudyData, after: StudyData): ActivityInput[] {
  const events: ActivityInput[] = []
  const add = (event: ActivityEvent, count: number) => {
    if (count > 0) events.push({ event, count })
  }
  for (const name of ['annotations', 'questions', 'sermons', 'answers'] as const) {
    if (name === 'answers' ? before.questions === after.questions : before[name] === after[name])
      continue
    const collection = (d: StudyData) =>
      name === 'answers' ? d.questions.flatMap((q) => q.answers) : d[name]
    const a = new Map(collection(before).map((v) => [v.id, v]))
    const b = new Map(collection(after).map((v) => [v.id, v]))
    add(`${name}Created`, [...b.keys()].filter((id) => !a.has(id)).length)
    add(`${name}Deleted`, [...a.keys()].filter((id) => !b.has(id)).length)
    add(
      `${name}Edited`,
      [...b].filter(([id, v]) => {
        const old = a.get(id)
        if (!old) return false
        // Question answer edits have their own counters.
        const content = (item: object) =>
          JSON.stringify(
            Object.fromEntries(
              Object.entries(item).filter(([key]) => key !== 'updatedAt' && key !== 'answers')
            )
          )
        return content(old) !== content(v)
      }).length
    )
  }
  const marks = (d: StudyData) =>
    new Set(
      d.history.flatMap((h) =>
        h.completed.map((v) => `${h.translation}:${h.book}:${h.chapter}:${v}`)
      )
    )
  const a = marks(before)
  const b = marks(after)
  add('versesMarked', [...b].filter((v) => !a.has(v)).length)
  add('versesUnmarked', [...a].filter((v) => !b.has(v)).length)
  if (JSON.stringify(before.preferences) !== JSON.stringify(after.preferences))
    add('preferencesChanged', 1)
  return events
}
export function activityMetrics(data: ActivityData, range: number, now = new Date()) {
  const today = localDay(now)
  const start = range ? dayOffset(now, 1 - range) : '0000-00-00'
  const selected = Object.entries(data.days)
    .filter(([day]) => day >= start && day <= today)
    .sort(([a], [b]) => a.localeCompare(b))
  const counts: ActivityCounts = {}
  const usage = Object.entries(tools).map(([id, label]) => ({
    id: id as StudyTool,
    label,
    views: 0,
    seconds: 0,
    searches: 0,
  }))
  const hours = Array<number>(24).fill(0)
  for (const [, day] of selected) {
    for (const [key, value] of Object.entries(day.counts))
      counts[key as ActivityEvent] = (counts[key as ActivityEvent] ?? 0) + value
    for (const tool of usage) {
      const saved = day.tools[tool.id]
      if (saved) {
        tool.views += saved.views
        tool.seconds += saved.seconds
        tool.searches += saved.searches
      }
    }
    day.hours.forEach((n, i) => {
      hours[i] += n
    })
  }
  const activeDates = Object.entries(data.days)
    .filter(([date, d]) => date <= today && (d.counts.seconds ?? 0) > 0)
    .map(([date]) => date)
    .sort()
  let longest = 0
  let running = 0
  let previous = ''
  for (const date of activeDates) {
    running = previous && dayOffset(new Date(`${previous}T12:00:00`), 1) === date ? running + 1 : 1
    longest = Math.max(longest, running)
    previous = date
  }
  let streak = 0
  const active = new Set(activeDates)
  let offset = active.has(today) ? 0 : -1
  while (active.has(dayOffset(now, offset))) {
    streak++
    offset--
  }
  const activeDays = selected.filter(([, d]) => (d.counts.seconds ?? 0) > 0).length
  const comparison: ActivityCounts = {}
  if (range)
    for (const [date, day] of Object.entries(data.days))
      if (date >= dayOffset(now, 1 - range * 2) && date < start)
        for (const [key, value] of Object.entries(day.counts))
          comparison[key as ActivityEvent] = (comparison[key as ActivityEvent] ?? 0) + value
  const groups: MetricGroup[] = [
    {
      title: 'Recorded activity',
      description:
        'Selected date range. Counters begin when activity tracking was introduced in this browser. Search counts include revisiting a result page.',
      metrics: Object.entries(eventLabels).map(([key, label]) => ({
        label,
        value: counts[key as ActivityEvent] ?? 0,
        ...(key === 'seconds' ? { unit: 'seconds' as const } : {}),
      })),
    },
    {
      title: 'Study rhythm',
      description:
        'Active days require recorded foreground time. Streaks are all-time; today’s streak remains alive if you studied yesterday.',
      metrics: [
        { label: 'Active days in range', value: activeDays },
        { label: 'Current streak', value: streak },
        { label: 'Longest streak', value: longest },
        {
          label: 'Average time per active day',
          value: activeDays ? (counts.seconds ?? 0) / activeDays : 0,
          unit: 'seconds',
        },
        {
          label: 'Average time per session started',
          value: counts.sessions ? (counts.seconds ?? 0) / counts.sessions : null,
          unit: 'seconds',
          detail: 'Period time divided by session starts; sessions can cross period boundaries.',
        },
        {
          label: 'Tools used in range',
          value: usage.filter((t) => t.views || t.seconds || t.searches).length,
        },
        {
          label: 'Busiest hour (0–23)',
          value: hours.some(Boolean) ? hours.indexOf(Math.max(...hours)) : null,
        },
      ],
    },
    {
      title: 'Discovery since tracking began',
      description:
        'Distinct items across all recorded activity, regardless of the selected range. Search text and note contents are never stored here.',
      metrics: Object.entries(data.unique).map(([key, values]) => ({
        label: {
          chapters: 'Distinct chapters visited',
          words: 'Distinct Strong’s entries',
          references: 'Distinct references explored',
          atlas: 'Distinct atlas entries',
          names: 'Distinct name entries',
          family: 'Distinct family entries',
        }[key]!,
        value: values.length,
      })),
    },
  ]
  return { counts, comparison, groups, usage, hours, activeDays, streak, longest, selected }
}
