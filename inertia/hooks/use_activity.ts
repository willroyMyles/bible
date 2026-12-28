import { workspaceKey } from '~/lib/workspace'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { usePage } from '@inertiajs/react'
import {
  applyActivity,
  emptyActivity,
  parseActivity,
  tools,
  type ActivityData,
  type ActivityInput,
  type StudyTool,
} from '../../shared/study_activity.js'

type Snapshot = { data: ActivityData; ready: boolean; error: string }
const initial: Snapshot = { data: emptyActivity(new Date(0)), ready: false, error: '' }
let snapshot = initial
let database: Promise<IDBDatabase> | undefined
let startup: Promise<void> | undefined
let queue = Promise.resolve()
let channel: BroadcastChannel | undefined
const listeners = new Set<() => void>()
let pending: ActivityInput[] = []
let currentTool: StudyTool | undefined
const publish = (update: Partial<Snapshot>) => {
  snapshot = { ...snapshot, ...update }
  listeners.forEach((notify) => notify())
}
function db() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(workspaceKey('bible-activity'), 1)
    request.onupgradeneeded = () => request.result.createObjectStore('activity')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Activity storage is blocked'))
  })
  return database
}
async function load() {
  const connection = await db()
  const data = await new Promise<ActivityData>((resolve, reject) => {
    const request = connection.transaction('activity').objectStore('activity').get('data')
    request.onsuccess = () => {
      try {
        resolve(request.result ? parseActivity(request.result) : emptyActivity())
      } catch (error) {
        reject(error)
      }
    }
    request.onerror = () => reject(request.error)
  })
  publish({ data, ready: true, error: '' })
}
function start() {
  startup ??= load()
    .then(() => {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(workspaceKey('bible-activity'))
        channel.onmessage = () => {
          queue = queue.then(load).catch(() => {
            publish({ error: 'Activity could not be refreshed. Reload to retry.' })
          })
        }
      }
    })
    .catch(() => {
      publish({
        error:
          'Activity storage is unavailable or unreadable. Existing records have not been replaced. Enable browser storage and reload to retry.',
      })
    })
  return startup
}
function subscribe(notify: () => void) {
  listeners.add(notify)
  void start()
  return () => {
    listeners.delete(notify)
  }
}
export function useActivity() {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => initial
  )
}

/** Independent transactions keep analytics failures from affecting personal notebook saves. */
export function recordActivity(input: ActivityInput | ActivityInput[]) {
  if (typeof window === 'undefined') return Promise.resolve()
  pending.push(
    ...(Array.isArray(input) ? input : [input]).map((item) => ({
      ...item,
      tool: item.tool ?? currentTool,
      at: item.at ?? new Date().toISOString(),
    }))
  )
  queue = queue.then(async () => {
    await start()
    if (!snapshot.ready || !pending.length) return
    const batch = [...pending]
    try {
      const connection = await db()
      const data = await new Promise<ActivityData>((resolve, reject) => {
        const tx = connection.transaction('activity', 'readwrite')
        let next: ActivityData
        const request = tx.objectStore('activity').get('data')
        request.onsuccess = () => {
          try {
            next = applyActivity(
              request.result ? parseActivity(request.result) : snapshot.data,
              batch
            )
            tx.objectStore('activity').put(next, 'data')
          } catch (error) {
            tx.abort()
            reject(error)
          }
        }
        tx.oncomplete = () => resolve(next)
        tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Activity write failed'))
      })
      pending.splice(0, batch.length)
      publish({ data, error: '' })
      channel?.postMessage('updated')
    } catch {
      publish({
        error:
          'Recent activity could not be saved. Keep this tab open and free browser storage; the next activity will retry. Notebook saving is separate.',
      })
    }
  })
  return queue
}

export function useActivityTracker() {
  const { component, url, props } = usePage()
  const timeline =
    (component === 'family_tree' && props.view === 'timeline') ||
    (component === 'atlas' && props.view === 'lifespans')
  const tool = timeline
    ? 'timeline'
    : Object.hasOwn(tools, component)
      ? (component as StudyTool)
      : undefined
  useEffect(() => {
    currentTool = tool
    if (!tool) return
    const events: ActivityInput[] = [{ event: 'views', tool }]
    const query = new URL(url, window.location.origin).searchParams
    const search =
      query.get('search') ||
      query.get('q') ||
      (tool === 'cross_references' || tool === 'reference_graph' ? query.get('verse') : '')
    if (search?.trim() && !props.error && !props.databaseError) {
      events.push({ event: 'searches', tool })
      const total =
        props.filteredTotal ??
        props.total ??
        (Array.isArray(props.categories)
          ? props.categories.length
          : Array.isArray(props.entries)
            ? props.entries.length
            : undefined)
      if (total === 0) events.push({ event: 'emptySearches', tool })
    }
    if (tool === 'atlas_entry' || tool === 'name_entry')
      events[0].unique = {
        kind: tool === 'atlas_entry' ? 'atlas' : 'names',
        id: url.split('?')[0].split('/').pop()!,
      }
    if (tool === 'concordance' && query.get('id'))
      events.push({
        event: 'wordLookups',
        tool,
        unique: {
          kind: 'words',
          id: query
            .get('id')!
            .toUpperCase()
            .replace(/^([HG])0+/, '$1'),
        },
      })
    if (tool === 'reference' && query.get('category')) events.push({ event: 'topicViews', tool })
    if (tool === 'reference_graph') events.push({ event: 'graphViews', tool })
    if (tool === 'atlas' && query.get('view') === 'map') events.push({ event: 'mapViews', tool })
    if (tool === 'timeline' || (tool === 'atlas' && query.get('view') === 'timeline'))
      events.push({ event: 'timelineViews', tool })
    void recordActivity(events)
    // Count successful navigations, not prop updates or render cycles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, url])
  useEffect(() => {
    if (!tool) return
    let sample = Date.now()
    let lastInput = sample
    let eligible = document.visibilityState === 'visible' && document.hasFocus()
    const tick = () => {
      const now = Date.now()
      const seconds =
        eligible && now - sample <= 15000
          ? Math.max(0, Math.min(now, lastInput + 60000) - sample) / 1000
          : 0
      if (seconds > 0) {
        // Attribute time either side of midnight to its actual local day.
        const end = sample + seconds * 1000
        const midnight = new Date(sample)
        midnight.setHours(24, 0, 0, 0)
        if (end > midnight.getTime()) {
          void recordActivity([
            {
              event: 'seconds',
              count: (midnight.getTime() - sample) / 1000,
              tool,
              at: new Date(midnight.getTime() - 1).toISOString(),
            },
            {
              event: 'seconds',
              count: (end - midnight.getTime()) / 1000,
              tool,
              at: new Date(end).toISOString(),
            },
          ])
        } else
          void recordActivity({
            event: 'seconds',
            count: seconds,
            tool,
            at: new Date(end).toISOString(),
          })
      }
      sample = now
    }
    const interact = () => {
      if (Date.now() - lastInput >= 60000) tick()
      lastInput = Date.now()
    }
    const visibility = () => {
      tick()
      eligible = document.visibilityState === 'visible' && document.hasFocus()
      if (eligible) lastInput = Date.now()
    }
    const hide = () => {
      tick()
      eligible = false
    }
    const timer = window.setInterval(tick, 10000)
    const inputs = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    inputs.forEach((event) =>
      window.addEventListener(event, interact, { passive: true, capture: true })
    )
    window.addEventListener('focus', visibility)
    window.addEventListener('blur', hide)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', visibility)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      tick()
      clearInterval(timer)
      inputs.forEach((event) => window.removeEventListener(event, interact, true))
      window.removeEventListener('focus', visibility)
      window.removeEventListener('blur', hide)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', visibility)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [tool])
}

/** Debounce local filters; retain only counts, never the query. Result updates alone are not searches. */
export function useLocalSearchActivity(
  query: string,
  matches: number,
  scope: 'chapter' | 'local' = 'local',
  enabled = true
) {
  const latest = useRef(matches)
  useEffect(() => {
    latest.current = matches
  }, [matches])
  useEffect(() => {
    if (!enabled || !query.trim()) return
    const timer = setTimeout(() => {
      const events: ActivityInput[] = [{ event: 'localSearches' }]
      if (scope === 'chapter') events.push({ event: 'chapterSearches' })
      if (latest.current === 0) events.push({ event: 'emptyLocalSearches' })
      void recordActivity(events)
    }, 800)
    return () => clearTimeout(timer)
  }, [query, scope, enabled])
}
