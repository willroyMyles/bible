import { plainText } from '#services/impactus_parser'
import type { PlanSummary, PlanLesson, StudyPlan, StudyLesson } from '../../shared/study_plans.js'

const ORIGIN = 'https://bibletalk.tv'
type ObjectData = Record<string, unknown>
const object = (value: unknown): ObjectData =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as ObjectData) : {}
export const validStudySlug = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,159}$/i.test(value)

function identity(value: unknown) {
  const item = object(value)
  if (!validStudySlug(item.slug) || !plainText(item.title))
    throw new Error('Invalid BibleTalk item')
  return { slug: item.slug, title: plainText(item.title) }
}
function summary(value: unknown): PlanSummary {
  const item = object(value)
  return { ...identity(item), level: Number(item.level ?? item.type_id) || 0 }
}
function lessonSummary(value: unknown): PlanLesson {
  const item = object(value)
  return {
    ...identity(item),
    excerpt: plainText(item.excerpt),
    scripture: plainText(item.bible_verse),
  }
}
// Only accept source-hosted media. Never fetch arbitrary URLs supplied in upstream JSON.
function mediaUrl(value: unknown, extension: string): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.origin === ORIGIN &&
      !url.username &&
      !url.password &&
      url.pathname.endsWith(extension)
      ? url.href
      : null
  } catch {
    return null
  }
}

export class BibleTalkClient {
  private cache = new Map<string, { expires: number; value: unknown }>()
  private pending = new Map<string, Promise<unknown>>()
  constructor(private fetcher: typeof fetch = (...args) => fetch(...args)) {}

  private async request(path: string, html = false): Promise<unknown> {
    const cached = this.cache.get(path)
    if (cached && cached.expires > Date.now()) return cached.value
    const pending = this.pending.get(path)
    if (pending) return pending
    const request = (async () => {
      const response = await this.fetcher(`${ORIGIN}/${path}`, {
        signal: AbortSignal.timeout(12_000),
        redirect: 'error',
        headers: { Accept: html ? 'text/html' : 'application/json' },
      })
      if (!response.ok) throw new Error(`BibleTalk returned ${response.status}`)
      // Bound both JSON and transcript responses, including chunked responses.
      const reader = response.body?.getReader()
      if (!reader) throw new Error('BibleTalk returned an empty response')
      let size = 0
      const chunks: Uint8Array[] = []
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > 4_000_000) {
          await reader.cancel()
          throw new Error('BibleTalk response is too large')
        }
        chunks.push(value)
      }
      const text = Buffer.concat(chunks).toString('utf8')
      const value: unknown = html ? text : JSON.parse(text)
      if (this.cache.size >= 150) this.cache.delete(this.cache.keys().next().value!)
      this.cache.set(path, { expires: Date.now() + 15 * 60_000, value })
      return value
    })()
    this.pending.set(path, request)
    try {
      return await request
    } finally {
      this.pending.delete(path)
    }
  }

  async plans(): Promise<PlanSummary[]> {
    const data = await this.request('plans.json')
    if (!Array.isArray(data)) throw new Error('Invalid BibleTalk plan catalog')
    return data.map(summary)
  }

  async plan(slug: string): Promise<StudyPlan> {
    if (!validStudySlug(slug)) throw new Error('Invalid plan')
    const data = object(await this.request(`plans/${slug}.json`))
    if (data.slug !== slug || !Array.isArray(data.series)) throw new Error('Invalid BibleTalk plan')
    return {
      ...summary(data),
      series: data.series.map((value) => {
        const series = object(value)
        if (!Array.isArray(series.items)) throw new Error('Invalid BibleTalk series')
        return {
          ...identity(series),
          excerpt: plainText(series.excerpt),
          lessons: series.items.map(lessonSummary),
        }
      }),
    }
  }

  async lesson(slug: string): Promise<StudyLesson> {
    if (!validStudySlug(slug)) throw new Error('Invalid lesson')
    const data = object(await this.request(`${slug}.json`))
    if (data.slug !== slug) throw new Error('Invalid BibleTalk lesson')
    let paragraphs: string[] = []
    let textError = false
    if (data.body_html_url) {
      try {
        if (data.body_html_url !== `${ORIGIN}/${slug}.body.html`)
          throw new Error('Invalid transcript URL')
        paragraphs = plainText(await this.request(`${slug}.body.html`, true))
          .split('\n')
          .filter(Boolean)
      } catch {
        textError = true
      }
    }
    const youtubeId = object(data.youtube).id
    return {
      ...lessonSummary(data),
      teacher: plainText(object(data.teacher).name),
      duration: plainText(data.duration_text),
      youtubeId: typeof youtubeId === 'string' && /^[\w-]{11}$/.test(youtubeId) ? youtubeId : null,
      videoUrl: mediaUrl(object(data.video).url, '.mp4'),
      audioUrl: mediaUrl(object(data.audio).url, '.mp3'),
      paragraphs,
      textError,
      questions: Array.isArray(data.discussion_questions)
        ? data.discussion_questions.map(plainText).filter(Boolean)
        : [],
    }
  }
}
export const bibleTalk = new BibleTalkClient()
