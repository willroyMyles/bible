import { workspaceKey } from '~/lib/workspace'
import { useEffect, useSyncExternalStore } from 'react'
import {
  parsePlanProgress,
  STUDY_PLAN_STORAGE,
  type PlanProgress,
} from '../../shared/study_plans.js'

type Snapshot = { data: Record<string, PlanProgress>; ready: boolean; error: string }
const initial: Snapshot = { data: {}, ready: false, error: '' }
let snapshot = initial
const listeners = new Set<() => void>()
function publish(value: Snapshot) {
  snapshot = value
  listeners.forEach((notify) => notify())
}
function refresh() {
  try {
    publish({
      data: parsePlanProgress(localStorage.getItem(workspaceKey(STUDY_PLAN_STORAGE))),
      ready: true,
      error: '',
    })
  } catch {
    publish({
      ...snapshot,
      ready: false,
      error:
        'Study progress could not be read. Enable browser storage and reload to retry. Existing data has not been replaced.',
    })
  }
}
function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}
function save(slug: string, update: (current: PlanProgress) => PlanProgress) {
  if (!snapshot.ready) return
  try {
    const data = parsePlanProgress(localStorage.getItem(workspaceKey(STUDY_PLAN_STORAGE)))
    data[slug] = update(data[slug] ?? { completed: [], lastLesson: null })
    localStorage.setItem(workspaceKey(STUDY_PLAN_STORAGE), JSON.stringify(data))
    publish({ data, ready: true, error: '' })
  } catch {
    publish({
      ...snapshot,
      error: 'Progress could not be saved. Free browser storage and try again.',
    })
  }
}
const visit = (plan: string, lesson: string, resume?: string, resumeTitle?: string) =>
  save(plan, (current) => ({
    ...current,
    lastLesson: lesson,
    resume,
    resumeTitle,
    updatedAt: new Date().toISOString(),
  }))

export function latestPlan(data: Record<string, PlanProgress>) {
  const plan = Object.entries(data)
    .filter(([, v]) => v.lastLesson)
    .sort(([, a], [, b]) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0]
  if (!plan) return
  const [slug, progress] = plan
  return {
    href:
      '/study-plans/' +
      encodeURIComponent(slug) +
      (progress.resume ? '/' + encodeURIComponent(progress.resume) : ''),
    title: progress.resumeTitle || slug.replaceAll('-', ' '),
  }
}

export function usePlanProgress() {
  const state = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => initial
  )
  useEffect(() => {
    refresh()
    const onStorage = (event: StorageEvent) => {
      if (event.key === workspaceKey(STUDY_PLAN_STORAGE) || event.key === null) refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  return {
    ...state,
    visit,
    toggle: (plan: string, lesson: string) =>
      save(plan, (current) => ({
        ...current,
        completed: current.completed.includes(lesson)
          ? current.completed.filter((id) => id !== lesson)
          : [...current.completed, lesson],
      })),
  }
}
