export type ThreadDirection = 'outgoing' | 'incoming' | 'both'
export type ChapterThreads = {
  book: string
  chapter: number
  verse: number
  direction: ThreadDirection
  minVotes: number | null
  books: { id: string; name: string }[]
  nodes: { verse: number; total: number; targets: { book: number; count: number }[] }[]
  total: number
  page: number
  totalPages: number
  passages: {
    key: string
    direction: 'outgoing' | 'incoming'
    votes: number
    reference: string
    text: string
    fallback: boolean
    verseCount: number
    chapters: { book: string; chapter: number; verse: number; endVerse: number; label: string }[]
  }[]
}

export function threadDirection(value: unknown): ThreadDirection {
  return value === 'incoming' || value === 'both' ? value : 'outgoing'
}

export type ThreadFilters = { direction: ThreadDirection; votes: 'supported' | 'all' }
export function threadFilters(direction: unknown, votes: unknown): ThreadFilters {
  return {
    direction: threadDirection(direction),
    votes: votes === 'supported' ? 'supported' : 'all',
  }
}

export type VotedEdge = readonly [from: number, start: number, end: number, votes: number]
type DirectedEdge = readonly [
  from: number,
  start: number,
  end: number,
  votes: number,
  incoming?: true,
]

// Orient each arc from the selected verse toward the passage the reader can follow.
// A citation to a range reaches every verse inside it, including its interior.
export function directedEdges(
  edges: readonly VotedEdge[],
  start: number,
  end: number,
  { direction, votes }: ThreadFilters
) {
  const result: DirectedEdge[] = []
  for (const edge of edges) {
    const [from, to, last, count] = edge
    if (votes === 'supported' && count < 4) continue
    const outgoing = direction !== 'incoming' && from >= start && from < end
    if (outgoing) result.push(edge)
    if (direction !== 'outgoing' && to < end && last >= start) {
      for (let here = Math.max(start, to); here <= Math.min(end - 1, last); here++) {
        if (outgoing && here === from) continue // Count a self-link once in Both.
        result.push([here, from, from, count, true])
      }
    }
  }
  return result
}
