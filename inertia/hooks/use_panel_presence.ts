import { useLayoutEffect, useState, type RefObject } from 'react'

// Keep an inert panel's contents mounted until its exit finishes. A new open
// cancels the pending hide, and reduced motion has no transitions to wait for.
export function usePanelPresence(open: boolean, panel: RefObject<HTMLElement | null>) {
  const [present, setPresent] = useState(open)
  if (open && !present) setPresent(true)

  useLayoutEffect(() => {
    if (open || !present) return
    const transitions = panel.current?.getAnimations() ?? []
    let cancelled = false
    void Promise.allSettled(transitions.map((t) => t.finished)).then(() => {
      if (!cancelled) setPresent(false)
    })
    return () => {
      cancelled = true
    }
  }, [open, present, panel])

  return present
}
