export type PlanSummary = {
  slug: string
  title: string
  level: number
}
export type PlanLesson = { slug: string; title: string; excerpt: string; scripture: string }
export type PlanSeries = {
  slug: string
  title: string
  excerpt: string
  lessons: PlanLesson[]
}
export type StudyPlan = PlanSummary & { series: PlanSeries[] }
export type StudyLesson = PlanLesson & {
  teacher: string
  duration: string
  youtubeId: string | null
  videoUrl: string | null
  audioUrl: string | null
  paragraphs: string[]
  textError: boolean
  questions: string[]
}
export type PlanProgress = { completed: string[]; lastLesson: string | null }
export const STUDY_PLAN_STORAGE = 'bible-study-plans-v1'

export function parsePlanProgress(raw: string | null): Record<string, PlanProgress> {
  if (!raw) return {}
  const data: unknown = JSON.parse(raw)
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid progress')
  const result: Record<string, PlanProgress> = {}
  for (const [slug, value] of Object.entries(data)) {
    if (!/^[a-z0-9-]+$/.test(slug) || !value || typeof value !== 'object') continue
    const entry = value as PlanProgress
    if (!Array.isArray(entry.completed) || !entry.completed.every((id) => typeof id === 'string'))
      throw new Error('Invalid progress')
    result[slug] = {
      completed: [...new Set(entry.completed)],
      lastLesson: typeof entry.lastLesson === 'string' ? entry.lastLesson : null,
    }
  }
  return result
}
