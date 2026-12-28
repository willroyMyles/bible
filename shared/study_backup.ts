import { mergeStudyBackup, parseStudyBackup, type StudyData } from './reader_study.js'
import { parsePlanProgress, type PlanProgress } from './study_plans.js'

export const accountCopyLimit = 8 * 1024 * 1024
export type Places = Record<string, { text: string; marked: boolean }>
export type StudyBackup = {
  version: 2
  study: StudyData
  plans: Record<string, PlanProgress>
  places: Places
}

export function parsePlaces(value: unknown): Places {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid saved places.')
  const places: Places = {}
  for (const [id, item] of Object.entries(value)) {
    if (
      !/^[a-zA-Z0-9_-]{1,160}$/.test(id) ||
      Object.hasOwn(Object.prototype, id) ||
      !item ||
      typeof item.text !== 'string' ||
      typeof item.marked !== 'boolean'
    )
      throw new Error('Invalid saved place.')
    places[id] = { text: item.text, marked: item.marked }
  }
  return places
}

export function parseBackup(value: unknown): StudyBackup {
  if (!value || typeof value !== 'object' || !('version' in value))
    return { version: 2, study: parseStudyBackup(value), plans: {}, places: {} }
  if (
    value.version !== 2 ||
    !('study' in value) ||
    !('plans' in value) ||
    !('places' in value) ||
    !value.plans ||
    typeof value.plans !== 'object'
  )
    throw new Error('Invalid study backup version or missing data.')
  const plans = parsePlanProgress(JSON.stringify(value.plans))
  if (Object.keys(plans).length !== Object.keys(value.plans).length)
    throw new Error('Invalid study plan progress.')
  return {
    version: 2,
    study: parseStudyBackup(value.study),
    plans,
    places: parsePlaces(value.places),
  }
}

export function mergeBackup(
  local: StudyBackup,
  incoming: StudyBackup,
  preferences = false
): StudyBackup {
  const plans = { ...local.plans }
  for (const [slug, other] of Object.entries(incoming.plans)) {
    const current = Object.hasOwn(plans, slug) ? plans[slug] : null
    plans[slug] = current
      ? {
          ...((current.updatedAt ?? '') >= (other.updatedAt ?? '') ? current : other),
          completed: [...new Set([...current.completed, ...other.completed])],
        }
      : { ...other }
    if (plans[slug].completed.includes(plans[slug].resume ?? '')) {
      delete plans[slug].resume
      delete plans[slug].resumeTitle
    }
  }
  const places = { ...local.places }
  for (const [id, other] of Object.entries(incoming.places)) {
    const current = places[id]
    const text = current?.text || ''
    places[id] = {
      marked: !!current?.marked || other.marked,
      text: !text
        ? other.text
        : !other.text || text.includes(other.text)
          ? text
          : other.text.includes(text)
            ? other.text
            : text + '\n\n' + other.text,
    }
  }
  const study = mergeStudyBackup(local.study, incoming.study)
  if (preferences) study.preferences = incoming.study.preferences
  return { version: 2, study: parseStudyBackup(study), plans, places }
}
