import { matchesSearch } from '../../shared/global_search.js'
import {
  passageLabel,
  passageUrl,
  type StudyData,
  type StudyQuestion,
  type NotebookNote,
} from '../../shared/reader_study.js'

type Kind = 'note' | 'question' | 'annotations' | 'sermons'

export function noteHref(kind: Kind, id: string) {
  const params = kind === 'note' || kind === 'question' ? { [kind]: id } : { tab: kind, note: id }
  return '/study-notes?' + new URLSearchParams(params)
}

export function questionSource(q: StudyQuestion) {
  if (!('book' in q)) return q.source
  return {
    title: passageLabel(q.book, q.chapter, q.start, q.end),
    href: passageUrl(q.book, q.chapter, q.translation, q.start, q.end),
  }
}

export function noteTitle(n: NotebookNote) {
  return n.title.trim() || n.text.trim().split('\n', 1)[0].slice(0, 100) || 'Untitled note'
}

// Dashboard and Home only need one link. Skip formatting and sorting the
// entire notebook, especially long sermon documents.
export function latestNote(data: StudyData) {
  let latest: { title: string; href: string; updatedAt: string } | undefined
  function consider(updatedAt: string, kind: Kind, id: string, title: () => string) {
    if (!latest || updatedAt > latest.updatedAt)
      latest = { updatedAt, href: noteHref(kind, id), title: title() }
  }
  for (const n of data.notebook) consider(n.updatedAt, 'note', n.id, () => noteTitle(n))
  for (const n of data.annotations)
    consider(n.updatedAt, 'annotations', n.id, () =>
      passageLabel(n.book, n.chapter, n.start, n.end)
    )
  for (const n of data.questions) consider(n.updatedAt, 'question', n.id, () => n.question)
  for (const n of data.sermons)
    consider(n.updatedAt, 'sermons', n.id, () => n.title || 'Untitled sermon')
  return latest
}

export function notebookItems(data: StudyData) {
  return [
    ...data.notebook.map((n) => ({
      type: 'Note' as const,
      note: n,
      title: noteTitle(n),
      text: n.text,
      quote: n.quote,
      tags: n.tags,
      color: n.color,
      href: noteHref('note', n.id),
      updated: n.updatedAt,
      source: n.source,
    })),
    ...data.annotations.map((a) => ({
      type: 'Annotation' as const,
      annotation: a,
      title: passageLabel(a.book, a.chapter, a.start, a.end),
      text: a.note,
      quote: a.quote,
      tags: a.tags,
      color: a.color,
      href: noteHref('annotations', a.id),
      updated: a.updatedAt,
      source: {
        title: 'Read in ' + a.translation.toUpperCase(),
        href: passageUrl(a.book, a.chapter, a.translation, a.start, a.end),
      },
    })),
    ...data.questions.map((q) => ({
      type: 'Question' as const,
      question: q,
      tags: q.tags ?? [],
      color: q.color ?? '',
      title: q.question,
      text: q.answers.map((a) => a.text).join(' '),
      quote: 'book' in q ? q.quote : '',
      href: noteHref('question', q.id),
      updated: q.updatedAt,
      source: questionSource(q),
    })),
    ...data.sermons.map((s) => ({
      type: 'Sermon' as const,
      title: s.title || 'Untitled sermon',
      text: s.speaker + ' ' + s.html.replace(/<[^>]*>/g, ' '),
      href: noteHref('sermons', s.id),
      updated: s.updatedAt,
      source: null,
    })),
  ].sort((a, b) => b.updated.localeCompare(a.updated))
}

export type NotebookItem = ReturnType<typeof notebookItems>[number]

export function matchesNotebook(item: NotebookItem, search: string) {
  return (
    !search ||
    matchesSearch(
      [
        item.title,
        item.text,
        item.source?.title,
        'quote' in item ? item.quote : '',
        'tags' in item ? item.tags.join(' ') : '',
      ].join(' '),
      search
    )
  )
}
