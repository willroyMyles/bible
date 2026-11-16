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
    verseCount: number
    chapters: { book: string; chapter: number; verse: number; endVerse: number; label: string }[]
  }[]
}

export function threadDirection(value: unknown): ThreadDirection {
  return value === 'incoming' || value === 'both' ? value : 'outgoing'
}
