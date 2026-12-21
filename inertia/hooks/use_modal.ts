import { useEffect, useRef } from 'react'

export function useModal(onClose: () => void) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current!
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    element.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = previousOverflow
      opener?.focus({ preventScroll: true })
    }
  }, [])

  // Keep native focus containment until the panel and backdrop finish fading.
  const close = async () => {
    const element = dialog.current
    if (!element || element.dataset.closing) return
    element.dataset.closing = 'true'
    const transitions = element.getAnimations()
    if (transitions.length) await Promise.allSettled(transitions.map((t) => t.finished))
    if (element.open) onClose()
  }

  return { dialog, close }
}
