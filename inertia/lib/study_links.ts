import { notebookItems, type NotebookItem } from './notebook'
import { passageLabel, type NotebookSource, type StudyData } from '../../shared/reader_study.js'
import type { LinkChain, LinkTarget, StudyLink } from '../../shared/study_links.js'

export function linkLibrary(data: StudyData) {
  return new Map(notebookItems(data).map((item) => [item.href, item]))
}

export type LinkLibrary = ReturnType<typeof linkLibrary>

export type ResolvedLink = {
  kind: LinkTarget['kind'] | NotebookItem['type']
  title: string
  href: string
  detail: string
  quote?: string
  passage?: NotebookSource
}

export function linkTitle(link: StudyLink, library: LinkLibrary) {
  return link.name ?? resolveLink(link.target, library).title
}

export function chainTitle(chain: LinkChain, library: LinkLibrary) {
  return chain.title ?? linkTitle(chain.links[0], library)
}

export function resolveLink(target: LinkTarget, library: LinkLibrary): ResolvedLink {
  if (target.kind !== 'Notebook') return target
  const item = library.get(target.href)
  if (!item) return { kind: 'Notebook', title: 'Item no longer in notebook', href: '', detail: '' }
  return {
    kind: item.type,
    title: item.title,
    href: item.href,
    passage:
      item.source &&
      (item.source.href.startsWith('/bible?') ||
        /[?&](passage|reference|verse)=/.test(item.source.href))
        ? item.source
        : undefined,
    quote: 'quote' in item ? item.quote : undefined,
    detail:
      item.type === 'Question' ? item.question.answers.map((a) => a.text).join('\n\n') : item.text,
  }
}

export const crossAnchor = (reference: string, direction: string) =>
  'connection-' + direction + '-' + reference.replace(/[^a-zA-Z0-9]+/g, '-')

export function crossLink(
  source: string,
  reference: string,
  direction: string,
  text: string,
  filters: {
    direction: string
    votes: string
    page: number
    testament?: string
    translation?: string
  }
): LinkTarget {
  const arrow = direction === 'incoming' ? '←' : '→'
  return {
    kind: 'Cross-reference',
    title: source + ' ' + arrow + ' ' + reference,
    detail: text.slice(0, 100000),
    href:
      '/cross-references?' +
      new URLSearchParams({ verse: source, ...filters, page: String(filters.page) }) +
      '#' +
      crossAnchor(reference, direction),
  }
}

export function passageName(
  item: StudyData['readingItems'][number] | StudyData['history'][number]
) {
  return passageLabel(item.book, item.chapter, item.verse, item.endVerse)
}
