import { passageLabel, passageUrl, type StudyData } from '../../shared/reader_study.js'

export function noteHref(tab: string, id: string) {
  return '/study-notes?' + new URLSearchParams({ tab, note: id })
}

export function notebookItems(data: StudyData) {
  return [
    ...data.notebook.map((n) => ({
      type: 'Pages' as const,
      title: n.title || 'Untitled page',
      text: [n.text, ...n.tags].join(' '),
      href: noteHref('pages', n.id),
      updated: n.updatedAt,
      source: n.source,
    })),
    ...data.annotations.map((a) => ({
      type: 'Annotations' as const,
      title: passageLabel(a.book, a.chapter, a.start, a.end),
      text: a.note,
      quote: a.quote,
      tags: a.tags,
      href: noteHref('annotations', a.id),
      updated: a.updatedAt,
      source: {
        title: 'Read in ' + a.translation.toUpperCase(),
        href: passageUrl(a.book, a.chapter, a.translation, a.start, a.end),
      },
    })),
    ...data.questions.map((q) => ({
      type: 'Q&A' as const,
      title: q.question,
      text: q.answers.map((a) => a.text).join(' ') || q.quote,
      href: noteHref('qa', q.id),
      updated: q.updatedAt,
      source: {
        title: passageLabel(q.book, q.chapter, q.start, q.end),
        href: passageUrl(q.book, q.chapter, q.translation, q.start, q.end),
      },
    })),
    ...data.sermons.map((s) => ({
      type: 'Sermons' as const,
      title: s.title || 'Untitled sermon',
      text: s.speaker + ' ' + s.html.replace(/<[^>]*>/g, ' '),
      href: noteHref('sermons', s.id),
      updated: s.updatedAt,
      source: null,
    })),
  ].sort((a, b) => b.updated.localeCompare(a.updated))
}
