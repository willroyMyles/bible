import { useDownloadedBundles } from './offline_download'
import { timelineHref } from '~/lib/timeline'
import { useOffline } from '~/hooks/use_offline'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { router, usePage } from '@inertiajs/react'
import { Search, ArrowUpRight, X } from 'lucide-react'
import { useStudy } from '~/hooks/use_study'
import {
  type SearchGroup,
  type SearchResponse,
  type SearchResult,
} from '../../shared/global_search.js'
import { matchesNotebook, notebookItems } from '~/lib/notebook'

export default function GlobalSearch({ onNotebook }: { onNotebook: (id: string) => void }) {
  const offline = useOffline()
  const { url } = usePage()
  const { data, lastVisit } = useStudy()
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [expand, setExpand] = useState(false)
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
    lastVisit?.translation ??
    'kjv'
  const bundles = useDownloadedBundles()
  const [privateSearch, setPrivateSearch] = useState(false)
  const [onlineSearch, setOnlineSearch] = useState(false)
  const saved = bundles?.some((code) => code === translation)
  const remote = saved && !offline && onlineSearch
  const requestKey = `${text}:${translation}:${retry}:${remote}`
  const response =
    !privateSearch && completed?.key === requestKey
      ? completed.response
      : { groups: [], unavailable: [] }
  const error = !privateSearch && completed?.key === requestKey ? completed.error : ''
  const loading = !privateSearch && text.length >= 2 && completed?.key !== requestKey
  const dismiss = () => {
    restoreFocus.current = true
    setOpen(false)
    setOnlineSearch(false)
    setShowFallback(false)
  }
  useLayoutEffect(() => {
    const button = trigger.current!
    const field = panel.current!
    const measure = () => {
      const offset = button.getBoundingClientRect().left - field.getBoundingClientRect().left
      field.style.setProperty('--search-origin', offset + 'px')
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [offline])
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
        setExpand(false)
        setOpen(true)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    if (privateSearch || !open || text.length < 2) return
    const timeout = setTimeout(async () => {
      try {
        const result = await fetch(`/search?${new URLSearchParams({ q: text, translation })}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json', ...(remote && { 'X-Bible-Online': '1' }) },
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
  }, [open, text, translation, requestKey, remote, privateSearch])
  const local: SearchGroup[] = []
  if (open && text.length >= 2) {
    const results = notebookItems(data)
      .filter((item) => matchesNotebook(item, text))
      .slice(0, 12)
      .map((item) => ({
        id: item.href,
        title: item.title,
        detail: item.text || item.source?.title || item.type,
        href: item.href,
        openInNotebook: item.type === 'Note' || item.type === 'Question',
      }))
    if (results.length) local.push({ label: 'Notebook', results })
  }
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
    setOnlineSearch(false)
    setQuery('')
    if (result.openInNotebook) onNotebook(result.href)
    else if (result.href === '/timeline') {
      const href = timelineHref(url)
      router.visit(href, { preserveState: href !== '/timeline' })
    } else router.visit(result.href)
  }
  let index = 0
  return (
    <div className="global-search" data-open={open} data-expand={expand}>
      <button
        ref={trigger}
        type="button"
        className="app-icon-button global-search__trigger"
        aria-label="Global search"
        title="Search everything (⌘ K / Ctrl K)"
        aria-keyshortcuts="Meta+k Control+k"
        aria-expanded={open}
        aria-controls={id}
        onClick={(event) => {
          setExpand(event.detail > 0)
          setOpen(true)
        }}
      >
        <Search size={19} aria-hidden="true" />
      </button>
      <div
        ref={panel}
        className="global-search__panel"
        inert={!open}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            setExpand(false)
            dismiss()
          }
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setOpen(false)
            setOnlineSearch(false)
          }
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
            <label>
              <input
                type="checkbox"
                checked={privateSearch}
                onChange={(event) => {
                  setPrivateSearch(event.target.checked)
                  setQuery('')
                }}
              />{' '}
              My notes only · stays on this device
            </label>
            <strong>
              {privateSearch
                ? 'Search your notes'
                : offline
                  ? 'Search offline'
                  : saved && !remote
                    ? 'Search downloads'
                    : 'Search your whole library'}
            </strong>
            {!privateSearch && saved && !offline && (
              <button type="button" className="il" onClick={() => setOnlineSearch(!onlineSearch)}>
                {remote ? 'Search downloads' : 'Search full library online'}
              </button>
            )}
            <span>
              {privateSearch
                ? 'Notes, questions, answers, annotations and sermons'
                : offline || (saved && !remote)
                  ? 'Saved passages, study tools & your notes'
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
