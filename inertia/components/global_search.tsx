import { useOffline } from '~/hooks/use_offline'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { router, usePage } from '@inertiajs/react'
import { Search, ArrowUpRight, X } from 'lucide-react'
import { useStudy } from '~/hooks/use_study'
import {
  matchesSearch,
  type SearchGroup,
  type SearchResponse,
  type SearchResult,
} from '../../shared/global_search.js'
import { noteHref } from '~/lib/notebook'
import { passageLabel } from '../../shared/reader_study.js'

export default function GlobalSearch({ onNotebook }: { onNotebook: (id: string) => void }) {
  const offline = useOffline()
  const { url } = usePage()
  const { data } = useStudy()
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [showFallback, setShowFallback] = useState(false)
  const [completed, setCompleted] = useState<{
    key: string
    response: SearchResponse
    error: string
  } | null>(null)
  const [retry, setRetry] = useState(0)
  const text = query.trim()
  const translation =
    new URL(url, 'https://bible.local').searchParams.get('translation') ??
    data.history[0]?.translation ??
    'kjv'
  const requestKey = `${text}:${translation}:${retry}`
  const response =
    completed?.key === requestKey ? completed.response : { groups: [], unavailable: [] }
  const error = completed?.key === requestKey ? completed.error : ''
  const loading = text.length >= 2 && completed?.key !== requestKey
  const dismiss = () => {
    restoreFocus.current = true
    setOpen(false)
    setShowFallback(false)
  }
  useLayoutEffect(() => {
    if (open) input.current?.focus({ preventScroll: true })
    else if (restoreFocus.current) {
      restoreFocus.current = false
      trigger.current?.focus({ preventScroll: true })
    }
  }, [open])
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        if (document.querySelector('dialog[open]')) return
        event.preventDefault()
        input.current?.focus({ preventScroll: true })
        setOpen(true)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    if (!open || text.length < 2) return
    const timeout = setTimeout(async () => {
      try {
        const result = await fetch(`/search?${new URLSearchParams({ q: text, translation })}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (!result.ok) throw new Error('Search failed')
        const results = (await result.json()) as SearchResponse
        if (!controller.signal.aborted)
          setCompleted({ key: requestKey, response: results, error: '' })
      } catch {
        if (!controller.signal.aborted)
          setCompleted({
            key: requestKey,
            response: { groups: [], unavailable: [] },
            error: 'Library search is unavailable. Your local notes are still searchable.',
          })
      }
    }, 200)
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [open, text, translation, requestKey])
  const local: SearchGroup[] =
    text.length >= 2
      ? [
          {
            label: 'Global notebook',
            results: data.notebook
              .filter((n) =>
                matchesSearch(`${n.title} ${n.text} ${n.tags.join(' ')} ${n.source.title}`, text)
              )
              .slice(0, 6)
              .map((n) => ({
                id: n.id,
                title: n.title || 'Untitled page',
                detail: n.text || n.source.title,
                href: n.source.href,
                notebookId: n.id,
              })),
          },
          {
            label: 'Study notes',
            results: [
              ...data.annotations
                .filter((n) =>
                  matchesSearch(
                    `${n.note} ${n.quote} ${n.tags.join(' ')} ${passageLabel(n.book, n.chapter)}`,
                    text
                  )
                )
                .slice(0, 4)
                .map((n) => ({
                  id: n.id,
                  title: passageLabel(n.book, n.chapter, n.start, n.end),
                  detail: n.note || n.quote,
                  href: noteHref('annotations', n.id),
                })),
              ...data.sermons
                .filter((n) =>
                  matchesSearch(`${n.title} ${n.speaker} ${n.html.replace(/<[^>]*>/g, ' ')}`, text)
                )
                .slice(0, 4)
                .map((n) => ({
                  id: n.id,
                  title: n.title || 'Untitled sermon',
                  detail: n.speaker || 'Sermon note',
                  href: `/study-notes?tab=sermons&note=${encodeURIComponent(n.id)}`,
                })),
              ...data.questions
                .filter((n) =>
                  matchesSearch(
                    `${n.question} ${n.quote} ${n.answers.map((a) => a.text).join(' ')}`,
                    text
                  )
                )
                .slice(0, 4)
                .map((n) => ({
                  id: n.id,
                  title: n.question,
                  detail: passageLabel(n.book, n.chapter, n.start, n.end),
                  href: `/study-notes?tab=qa&note=${encodeURIComponent(n.id)}`,
                })),
            ],
          },
        ].filter((g) => g.results.length)
      : []
  const priority = (g: SearchGroup) =>
    g.label === 'Jump to passage' ||
    g.label === 'Matching topic' ||
    g.label === 'Bible · ' + translation.toUpperCase()
  const fallbackAction = {
    id: 'show-kjv',
    title: 'Show KJV matches',
    detail:
      translation === 'esv'
        ? 'ESV text search is unavailable.'
        : 'No matching verses in ' + translation.toUpperCase() + '.',
    href: '',
  }
  const groups: SearchGroup[] = [
    ...response.groups.filter(priority),
    ...local,
    ...response.groups.filter((g) => !priority(g)),
  ].map((group) => ({
    ...group,
    results:
      group.fallback && !showFallback
        ? [fallbackAction]
        : group.more
          ? [
              ...group.results,
              {
                id: `more-${group.label}`,
                title: `See all matches in ${group.label}`,
                detail: 'Continue searching this tab',
                href: group.more,
              },
            ]
          : group.results,
  }))
  const results = groups.flatMap((group) => group.results)
  useEffect(() => {
    menu.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])
  const navigate = (result: SearchResult) => {
    if (result === fallbackAction) {
      setShowFallback(true)
      input.current?.focus()
      return
    }
    setShowFallback(false)
    setOpen(false)
    setQuery('')
    if (result.notebookId) onNotebook(result.notebookId)
    else router.visit(result.href)
  }
  let index = 0
  return (
    <div className="global-search" data-open={open}>
      <button
        ref={trigger}
        type="button"
        className="app-icon-button global-search__trigger"
        aria-label="Global search"
        title="Search everything (⌘ K / Ctrl K)"
        aria-keyshortcuts="Meta+k Control+k"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(true)}
      >
        <Search size={19} aria-hidden="true" />
      </button>
      <div
        className="global-search__panel"
        inert={!open}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            dismiss()
          }
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
        }}
      >
        <div className="global-search__field">
          <Search size={19} aria-hidden="true" />
          <input
            ref={input}
            id={id}
            aria-label="Search all tabs or jump to a verse"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={open ? `${id}-results` : undefined}
            aria-activedescendant={open && results[active] ? `${id}-result-${active}` : undefined}
            autoComplete="off"
            maxLength={200}
            placeholder={offline ? 'Search offline…' : 'Search or jump to a verse…'}
            value={query}
            onChange={(event) => {
              setShowFallback(false)
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                if (results.length)
                  setActive(
                    (current) =>
                      (current + (event.key === 'ArrowDown' ? 1 : -1) + results.length) %
                      results.length
                  )
              } else if (event.key === 'Enter' && open && results[active]) {
                event.preventDefault()
                const selected = results[active]
                navigate(
                  event.altKey && selected.crossHref
                    ? { ...selected, href: selected.crossHref }
                    : selected
                )
              }
            }}
          />
          <button
            type="button"
            aria-label={query ? 'Clear global search' : 'Close global search'}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (!query) return dismiss()
              setQuery('')
              input.current?.focus()
            }}
          >
            <X size={17} />
          </button>
        </div>
        <div className="global-search__menu" ref={menu}>
          <div className="global-search__intro">
            <strong>{offline ? 'Search offline' : 'Search your whole library'}</strong>
            <span>
              {offline
                ? translation.toUpperCase() + ' passages and your notes'
                : 'Top matches from passages, people, places, words & your notes'}
            </span>
          </div>
          {text.length < 2 && (
            <p className="global-search__message">
              Type at least two characters. Try “faith”, “Jerusalem”, “G26”, or “John 3:16–18”.
            </p>
          )}
          {loading && (
            <p className="global-search__message" role="status">
              Searching the library…
            </p>
          )}
          {error && (
            <p className="global-search__message" role="alert">
              {error} <button onClick={() => setRetry((v) => v + 1)}>Retry</button>
            </p>
          )}
          <div id={`${id}-results`} role="listbox" aria-label="Global search results">
            {groups.map((group) => (
              <div key={group.label} role="group" aria-label={group.label}>
                <div className="global-search__group">{group.label}</div>
                {group.results.map((result) => {
                  const position = index++
                  return (
                    <div
                      key={result.id}
                      id={`${id}-result-${position}`}
                      role="option"
                      aria-selected={active === position}
                      className="global-search__result"
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseMove={() => setActive(position)}
                      onClick={() => navigate(result)}
                    >
                      <div>
                        <strong>{result.title}</strong>
                        <span>{result.detail}</span>
                      </div>
                      {result.crossHref ? (
                        <button
                          type="button"
                          className="il"
                          tabIndex={-1}
                          title="Open cross-references (Alt + Enter)"
                          onClick={(event) => {
                            event.stopPropagation()
                            navigate({ ...result, href: result.crossHref! })
                          }}
                        >
                          Cross-references
                        </button>
                      ) : (
                        <ArrowUpRight size={15} aria-hidden="true" />
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          {!loading && !error && text.length >= 2 && !results.length && (
            <p className="global-search__message" role="status">
              No results for “{text}”. Try another word or a passage like John 3:16.
            </p>
          )}
          {!!response.unavailable.length && (
            <p className="global-search__message" role="status">
              Could not search {response.unavailable.join(' and ')}. Other results are available.
            </p>
          )}
          {!!results.length && (
            <div className="global-search__footer">
              ↑ ↓ to explore · Enter to open{' '}
              {results[active]?.crossHref && '· Alt + Enter for references '}· Esc to close
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
