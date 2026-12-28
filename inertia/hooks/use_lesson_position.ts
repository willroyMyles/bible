import { workspaceKey } from '~/lib/workspace'
import { useEffect, useRef, useState } from 'react'

type LessonMode = 'watch' | 'read' | 'listen'
type Position = { mode: LessonMode; paragraph?: number; fraction?: number }

function load(key: string): Position {
  try {
    const value = JSON.parse(localStorage.getItem(workspaceKey(key)) ?? 'null')
    if (['watch', 'read', 'listen'].includes(value?.mode)) return value
  } catch {
    // Unavailable storage should not prevent opening the lesson.
  }
  return { mode: 'watch' }
}

function save(key: string, position: Position) {
  try {
    localStorage.setItem(workspaceKey(key), JSON.stringify(position))
  } catch {
    // Format and scroll preferences are optional and separate from completed lessons.
  }
}

// Each lesson mounts its own reader. Anchor to text so a different viewport can
// still resume the paragraph, even if the series outline or line wrapping changed.
export function useLessonPosition(slug: string, offline = false) {
  const key = 'bible-study-lesson-v1:' + slug
  const [selected, select] = useState(() => load(key).mode)
  const mode = offline ? 'read' : selected
  const transcript = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const saved = load(key)
    if (saved.mode !== mode) save(key, { ...saved, mode })
    const paragraphs = Array.from(
      transcript.current?.querySelectorAll<HTMLParagraphElement>(':scope > p') ?? []
    )
    if (mode !== 'read' || !paragraphs.length) return

    let timer: number | undefined
    let pending: Position | undefined
    function flush() {
      window.clearTimeout(timer)
      if (pending) save(key, pending)
      pending = undefined
    }
    function remember() {
      const line = window.innerHeight / 3
      const index = paragraphs.findIndex((p) => p.getBoundingClientRect().bottom > line)
      const rect = (paragraphs[index] ?? paragraphs[paragraphs.length - 1]).getBoundingClientRect()
      pending =
        index === 0 && rect.top > line
          ? { mode: 'read' }
          : {
              mode: 'read',
              paragraph: index < 0 ? paragraphs.length - 1 : index,
              fraction: Math.min(1, Math.max(0, (line - rect.top) / rect.height)),
            }
      window.clearTimeout(timer)
      timer = window.setTimeout(flush, 120)
    }
    const frame = requestAnimationFrame(() => {
      const { paragraph, fraction } = saved
      // Follow explicit notebook links to discussion questions instead of the saved text.
      if (
        !window.location.hash &&
        paragraph !== undefined &&
        Number.isInteger(paragraph) &&
        paragraphs[paragraph] &&
        fraction !== undefined &&
        fraction >= 0 &&
        fraction <= 1
      ) {
        const rect = paragraphs[paragraph].getBoundingClientRect()
        window.scrollBy(0, rect.top + rect.height * fraction - window.innerHeight / 3)
      }
    })
    window.addEventListener('scroll', remember, { passive: true })
    window.addEventListener('pagehide', flush)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', remember)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [key, mode])

  return {
    mode,
    transcript,
    setMode: select,
  }
}
