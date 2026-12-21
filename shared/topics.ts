import type { ScriptureReader } from './scripture_reader.js'
import { bibleTopics } from '../app/data/bible_topics.js'

export function topicalReferences(readReference: ScriptureReader['readReference']) {
  const topics = bibleTopics.map((topic) => ({
    ...topic,
    passages: topic.refs.map((reference) => {
      const chapter = readReference(reference)
      if (!chapter) throw new Error(`Invalid topical Bible reference: ${reference}`)
      return {
        reference,
        testament: chapter.selectedBook.testament,
        verses: chapter.verses.slice(chapter.verse - 1, chapter.endVerse).map((text, index) => ({
          number: chapter.verse + index,
          text,
        })),
      }
    }),
  }))

  return function browseReferences(
    topicInput: unknown,
    searchInput: unknown,
    testamentInput: unknown
  ) {
    const search = typeof searchInput === 'string' ? searchInput.trim().slice(0, 200) : ''
    const testament = testamentInput === 'old' || testamentInput === 'new' ? testamentInput : 'all'
    const matches = topics.filter((topic) =>
      `${topic.name} ${topic.description} ${topic.keywords}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
    const selected = matches.find((topic) => topic.id === (topicInput ?? 'faith')) ?? matches[0]
    const passages =
      selected?.passages.filter(
        (passage) =>
          testament === 'all' ||
          passage.testament === (testament === 'old' ? 'Old Testament' : 'New Testament')
      ) ?? []

    return {
      search,
      testament,
      totalCategories: topics.length,
      categories: matches.map(({ id, name, passages: refs }) => ({ id, name, count: refs.length })),
      selectedCategory: selected
        ? {
            id: selected.id,
            name: selected.name,
            description: selected.description,
            count: selected.passages.length,
          }
        : null,
      passages: passages.map((passage) => ({
        ...passage,
        relatedCategories: topics
          .filter((topic) => topic.id !== selected?.id && topic.refs.includes(passage.reference))
          .map(({ id, name }) => ({ id, name })),
      })),
    }
  }
}
