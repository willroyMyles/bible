import { Fragment } from 'react'
import type { WordMatch } from '../../shared/chapter_search.js'

export default function ChapterSearchText({
  text,
  matches,
  offset = 0,
}: {
  text: string
  matches: WordMatch[]
  offset?: number
}) {
  const visibleMatches = matches
    .filter((match) => match.start < offset + text.length && match.end > offset)
    .map((match) => ({
      start: Math.max(0, match.start - offset),
      end: Math.min(text.length, match.end - offset),
    }))
  const parts = visibleMatches.map((match, index) => {
    const { start, end } = match
    const before = text.slice(index ? visibleMatches[index - 1].end : 0, start)
    return (
      <Fragment key={start}>
        {before}
        <mark className="study-search-match">{text.slice(start, end)}</mark>
      </Fragment>
    )
  })
  return (
    <>
      {parts}
      {text.slice(visibleMatches.at(-1)?.end ?? 0)}
    </>
  )
}
