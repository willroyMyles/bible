// Keep a verse anchored across changes to the reader width, toolbar or visible pane.
export function captureReadingPosition(reader: HTMLElement | null) {
  if (!reader?.getClientRects().length) return
  const viewport = reader.getBoundingClientRect()
  const top = Math.max(
    60,
    viewport.top,
    reader.querySelector('.study-reader-header')?.getBoundingClientRect().bottom ?? 0
  )
  const bottom = Math.min(window.innerHeight, viewport.bottom)
  if (bottom <= top) return
  const middle = (top + bottom) / 2
  const nodes = Array.from(
    reader.querySelectorAll<HTMLElement>('[data-reading-verse], .study-verse[id]')
  )
  const verse = nodes.find((node) => node.getBoundingClientRect().bottom >= middle) ?? nodes.at(-1)
  if (!verse) return
  const y = verse.getBoundingClientRect().top
  if (y > bottom || verse.getBoundingClientRect().bottom < top) return
  return () => {
    const anchor = verse.isConnected ? verse : document.getElementById(verse.id)
    if (!anchor?.getClientRects().length || !reader.contains(anchor)) return
    const delta = anchor.getBoundingClientRect().top - y
    if (window.matchMedia('(max-width: 720px)').matches) window.scrollBy(0, delta)
    else reader.scrollBy(0, delta)
  }
}
