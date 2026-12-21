// Both searches accept the same reference syntax. The picker also suggests incomplete verses.
export function parsePassageQuery(input: string, partial = false) {
  const match = input
    .trim()
    .match(/^([1-3]?\s*[a-z][a-z\s-]*?)(?:\s*(\d+)(?:\s*:\s*(\d*)(?:\s*[-–]\s*(\d+))?)?)?$/i)
  if (!match || (match[3] === '' && (!partial || match[4]))) return null
  const [, name, chapterText, verseText, endText] = match
  const normalize = (value: string) => value.toLowerCase().replace(/[\s-]/g, '')
  return {
    matches: (book: string) => normalize(book).startsWith(normalize(name)),
    chapterText,
    verseText,
    endText,
  }
}
