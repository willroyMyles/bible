import { useEffect, useState } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { useStudy } from '~/hooks/use_study'
import { matchesNotebook } from '~/lib/notebook'
import {
  crossLink,
  passageName,
  chainTitle,
  resolveLink,
  type LinkLibrary,
} from '~/lib/study_links'
import { validLinkUrl, type LinkTarget, type LinkChain } from '../../shared/study_links.js'
import { passageLabel, passageUrl } from '../../shared/reader_study.js'
import { bookCatalog } from '../../shared/bible_catalog.js'
import { parsePassageQuery } from '../../shared/passage_query.js'
import type { ChapterThreads } from '../../shared/reader_threads.js'
import type { SearchResponse } from '../../shared/global_search.js'

function threadUrl(query: string, page: number) {
  const parsed = parsePassageQuery(query)
  if (!parsed?.chapterText || !parsed.verseText || parsed.endText) return ''
  const books = bookCatalog.filter((b) => parsed.matches(b.name))
  const book =
    books.find((b) => b.name.toLowerCase() === query.split(/\s+\d+:/)[0].toLowerCase()) ??
    (books.length === 1 ? books[0] : null)
  if (!book || Number(parsed.chapterText) > book.chapters) return ''
  return (
    '/bible/threads?' +
    new URLSearchParams({
      book: book.id,
      chapter: parsed.chapterText,
      verse: parsed.verseText,
      direction: 'both',
      votes: 'all',
      page: String(page),
      translation: 'kjv',
    })
  )
}

async function searchTargets(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error()
  if (url.startsWith('/bible/threads')) {
    const result: ChapterThreads = await response.json()
    const reference = passageLabel(result.book, result.chapter, result.verse)
    return {
      pages: result.totalPages,
      targets: result.passages.map((p) =>
        crossLink(reference, p.reference, p.direction, p.text, {
          direction: result.direction,
          votes: 'all',
          page: result.page,
        })
      ),
    }
  }
  const result: SearchResponse = await response.json()
  const targets = result.groups.flatMap((group) =>
    group.results
      .filter((r) => validLinkUrl(r.href) && r.href !== '/links')
      .map((r): LinkTarget => ({
        kind: r.href.startsWith('/bible?') ? 'Passage' : 'Library',
        title: r.title.slice(0, 500),
        detail: (r.preview || r.detail).slice(0, 100000),
        href: r.href,
      }))
  )
  return { pages: 1, targets }
}

const modes = ['Notebook', 'Bible & library', 'Cross-references', 'Custom', 'Join chain'] as const
type Mode = (typeof modes)[number]

export default function LinkPicker({
  library,
  onPick,
  join,
  initialVerse = '',
}: {
  library: LinkLibrary
  onPick: (target: LinkTarget) => void
  join?: { chain: LinkChain; onJoin: (other: LinkChain) => void }
  initialVerse?: string
}) {
  const { data, lastVisit } = useStudy()
  const [mode, setMode] = useState<Mode>(library.size ? 'Notebook' : 'Bible & library')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(40)
  const [address, setAddress] = useState('')
  const [result, setResult] = useState<{
    url: string
    targets: LinkTarget[]
    pages: number
    error?: string
  }>()
  const text = query.trim()
  const cross = mode === 'Cross-references'
  const url = cross
    ? threadUrl(text, page)
    : mode === 'Bible & library' && text.length >= 2
      ? '/search?' + new URLSearchParams({ q: text, translation: lastVisit?.translation ?? 'kjv' })
      : ''
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await searchTargets(url, controller.signal)
        if (!controller.signal.aborted) setResult({ url, ...response })
      } catch {
        if (!controller.signal.aborted)
          setResult({
            url,
            targets: [],
            pages: 1,
            error: 'Could not load results. Check the reference or your connection.',
          })
      }
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [url])
  const response = result?.url === url ? result : null
  const local =
    mode === 'Notebook' ? [...library.values()].filter((item) => matchesNotebook(item, text)) : []
  const recent = [...data.readingItems, ...data.history.filter((h) => !h.progressOnly).slice(0, 12)]
  const targets: LinkTarget[] =
    mode === 'Notebook'
      ? local.slice(0, limit).map((item) => ({ kind: 'Notebook', href: item.href }))
      : mode === 'Bible & library' && !text
        ? recent.slice(0, limit).map((item) => ({
            kind: 'Passage',
            title: passageName(item),
            detail: ('label' in item && item.label) || item.translation.toUpperCase(),
            href: passageUrl(item.book, item.chapter, item.translation, item.verse, item.endVerse),
          }))
        : (response?.targets ?? [])
  const others = data.chains.filter((c) => c.links.length && c.id !== join?.chain.id)
  const invalid = !!address.trim() && !validLinkUrl(address.trim())
  return (
    <div className="link-picker">
      <div className="link-modes" role="group" aria-label="Link sources">
        {modes
          .filter((m) => m !== 'Join chain' || (join && others.length))
          .map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={m === mode}
              onClick={() => {
                setMode(m)
                setPage(1)
                setLimit(40)
                setQuery(m === 'Cross-references' ? initialVerse : '')
              }}
            >
              {m}
            </button>
          ))}
      </div>
      {mode === 'Custom' ? (
        <form
          className="link-custom"
          onSubmit={(event) => {
            event.preventDefault()
            if (!invalid && text)
              onPick({ kind: 'Custom', title: text, href: address.trim(), detail: '' })
          }}
        >
          <label className="field">
            Title
            <input
              className="field__input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={500}
              required
              placeholder="A thought, person or topic"
            />
          </label>
          <label className="field">
            URL (optional)
            <input
              className="field__input"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={2000}
              placeholder="https://… or /…"
            />
          </label>
          {invalid && <p role="alert">Enter an http or https URL, or a path starting with /.</p>}
          <button className="btn btn--primary" disabled={!text || invalid}>
            Add link
          </button>
        </form>
      ) : mode === 'Join chain' && join ? (
        <>
          <p>Choose a chain to move all its links to the end of this one.</p>
          <div className="link-results">
            {others.map((other) => (
              <button key={other.id} onClick={() => join.onJoin(other)}>
                <ArrowRight size={16} />
                <span>
                  <strong>{chainTitle(other, library)}</strong>
                  <small>{other.links.length} links</small>
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <input
            type="search"
            className="field__input"
            aria-label={'Search ' + mode}
            maxLength={200}
            value={query}
            placeholder={
              cross
                ? 'Starting verse, e.g. John 3:16'
                : mode === 'Notebook'
                  ? 'Find a question, note, annotation or sermon…'
                  : 'Search verses, words, people, places or topics…'
            }
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
              setLimit(40)
            }}
          />
          {url && !response ? (
            <p role="status">Searching…</p>
          ) : !targets.length ? (
            <p role="status">
              {response?.error ??
                (mode === 'Notebook' && !library.size
                  ? 'Your saved notes, questions, annotations and sermons will appear here.'
                  : cross && !url
                    ? 'Enter a single verse to see incoming and outgoing references.'
                    : mode === 'Bible & library' && text.length < 2
                      ? 'Try John 3:16 or search for a name like Ruth.'
                      : 'No matching items.')}
            </p>
          ) : (
            <div className="link-results" key={mode + page}>
              {targets.map((target, i) => {
                const item = resolveLink(target, library)
                const preview = [item.quote, item.detail].filter(Boolean).join(' ')
                return (
                  <button type="button" key={i} onClick={() => onPick(target)}>
                    <span>
                      <small>{item.kind}</small>
                      <strong>{item.title}</strong>
                      {item.passage && /\d+:\d+/.test(item.passage.title) && (
                        <small>{item.passage.title}</small>
                      )}
                      {preview && <span>{preview.slice(0, 200)}</span>}
                    </span>
                    <Plus size={16} />
                  </button>
                )
              })}
              {(local.length > limit ||
                (mode === 'Bible & library' && !text && recent.length > limit)) && (
                <button onClick={() => setLimit(limit + 40)}>Show more</button>
              )}
            </div>
          )}
          {response && response.pages > 1 && (
            <div className="chain-toolbar">
              <button disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              {page} / {response.pages}
              <button disabled={page === response.pages} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
