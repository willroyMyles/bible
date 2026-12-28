import { useDownload } from '~/components/offline_download'
import { savedArticles } from '~/offline/articles'
import { useState, useEffect } from 'react'
import { useContext } from 'react'
import { ReaderSession } from '~/hooks/use_update_toast'
import { useOffline } from '~/hooks/use_offline'
import { formatNumber } from '../../shared/format_number.js'
import ScriptureLinks from '~/components/scripture_links'
import { Form, Link } from '@adonisjs/inertia/react'
import { router } from '@inertiajs/react'
import { BookOpen, ExternalLink, RefreshCw, Settings as SettingsIcon } from 'lucide-react'
import type { DevotionalFilters, DevotionalPreview } from '../../shared/devotionals'
import AppLayout from '~/layouts/app'
import Page from '~/components/page'
import '~/css/devotionals.css'

type Props = {
  references: string[]
  devotionals: DevotionalPreview[]
  filters: DevotionalFilters
  authors: { id: number; name: string }[]
  terms: { id: number; name: string; kind: string }[]
  total: number
  libraryTotal: number
  lastSyncedAt: string | null
  syncing: boolean
  page: number
  lastPage: number
  pageSize: number
}

function dateLabel(value: string) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export default function Devotionals({
  devotionals,
  references,
  filters,
  authors,
  terms,
  total,
  libraryTotal,
  lastSyncedAt,
  syncing,
  page,
  lastPage,
  pageSize,
}: Props) {
  const offline = useOffline()
  const { canImport } = useContext(ReaderSession)
  const { saved } = useDownload()
  const [articles, setArticles] = useState<Record<string, string[]>>({})
  useEffect(() => {
    let active = true
    if (saved)
      void savedArticles(saved.cache)
        .then((rows) => {
          if (active) setArticles(rows)
        })
        .catch(() => {})
    return () => {
      active = false
    }
  }, [saved])
  const query = (changes: Record<string, string | number>) =>
    new URLSearchParams(
      Object.entries({ ...filters, ...changes })
        .filter(([, value]) => value !== '')
        .map(([key, value]) => [key, String(value)])
    ).toString()
  const href = (changes: Record<string, string | number>) => `/devotionals?${query(changes)}`
  return (
    <Page
      title="Devotionals"
      description={
        offline
          ? 'Read downloaded devotionals and follow their Scripture references.'
          : 'Find encouragement for today. Explore a preview, then continue reading with Impactus.'
      }
      actions={
        <Link href="/settings?tab=devotionals" className="btn btn--secondary">
          <SettingsIcon size={15} />
          Manage sources
        </Link>
      }
    >
      <form
        className="devotional-filters"
        role="search"
        aria-label="Search devotionals"
        key={JSON.stringify(filters)}
        onSubmit={(event) => {
          event.preventDefault()
          router.get(
            '/devotionals',
            Object.fromEntries(new FormData(event.currentTarget).entries())
          )
        }}
      >
        <div className="devotional-search-row">
          <label className="field devotional-search-field" htmlFor="devotional-search">
            <span className="field__label">Search devotionals</span>
            <input
              className="field__input"
              id="devotional-search"
              type="search"
              name="search"
              placeholder="Search titles, previews, scripture, or topics…"
              defaultValue={filters.search}
              maxLength={200}
            />
          </label>
          <button className="btn btn--primary" type="submit">
            Search
          </button>
          <Link className="btn btn--ghost" href="/devotionals">
            Reset
          </Link>
        </div>
        <div className="devotional-filter-grid">
          <label className="field" htmlFor="devotional-author">
            <span className="field__label">Author</span>
            <select
              className="field__input"
              name="author"
              id="devotional-author"
              defaultValue={filters.author}
            >
              <option value="">All authors</option>
              {authors.map((author) => (
                <option value={author.id} key={author.id}>
                  {author.name}
                </option>
              ))}
            </select>
          </label>
          {(['category', 'tag'] as const).map((kind) => (
            <label className="field" htmlFor={`devotional-${kind}`} key={kind}>
              <span className="field__label">{kind === 'category' ? 'Category' : 'Tag'}</span>
              <select
                className="field__input"
                id={`devotional-${kind}`}
                name={kind}
                defaultValue={filters[kind]}
              >
                <option value="">{kind === 'category' ? 'All categories' : 'All tags'}</option>
                {terms
                  .filter((term) => term.kind === kind)
                  .map((term) => (
                    <option value={term.id} key={term.id}>
                      {term.name}
                    </option>
                  ))}
              </select>
            </label>
          ))}
          <label className="field" htmlFor="devotional-from">
            <span className="field__label">From date</span>
            <input
              type="date"
              className="field__input"
              id="devotional-from"
              name="from"
              defaultValue={filters.from}
            />
          </label>
          <label className="field" htmlFor="devotional-to">
            <span className="field__label">To date</span>
            <input
              type="date"
              className="field__input"
              id="devotional-to"
              name="to"
              defaultValue={filters.to}
            />
          </label>
          <label className="field" htmlFor="devotional-sort">
            <span className="field__label">Sort by</span>
            <select
              className="field__input"
              id="devotional-sort"
              name="sort"
              defaultValue={filters.sort}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
        </div>
      </form>
      <div className="devotional-results-heading">
        <p aria-live="polite">
          {formatNumber(total)} {total === 1 ? 'devotional' : 'devotionals'}
          {total !== libraryTotal
            ? ` · ${formatNumber(libraryTotal)} in library`
            : ' in your library'}
        </p>
        <div className="devotional-refresh">
          <span>
            Impactus ·{' '}
            {lastSyncedAt ? (
              <>
                Last updated{' '}
                <time dateTime={lastSyncedAt}>
                  {new Date(lastSyncedAt).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </time>
              </>
            ) : (
              'No imports yet'
            )}
          </span>
          {offline || !canImport ? null : syncing ? (
            <button className="btn btn--secondary" onClick={() => router.reload()}>
              <RefreshCw size={15} /> Importing… Check status
            </button>
          ) : (
            <Form route="settings.devotionals.sync" options={{ preserveScroll: true }}>
              {({ processing }) => (
                <>
                  <input type="hidden" name="mode" value="latest" />
                  <input type="hidden" name="libraryFilters" value={query({ page: 1 })} />
                  <button className="btn btn--secondary" type="submit" disabled={processing}>
                    <RefreshCw size={15} /> {processing ? 'Refreshing…' : 'Refresh latest 30'}
                  </button>
                </>
              )}
            </Form>
          )}
        </div>
      </div>
      {devotionals.length ? (
        <>
          <div className="devotional-list">
            {devotionals.map((entry) => (
              <article className="devotional-preview" key={entry.id}>
                {!offline && entry.imageUrl && (
                  <img
                    className="devotional-preview-image"
                    src={entry.imageUrl}
                    alt={entry.imageAlt}
                    loading="lazy"
                    width="240"
                    height="126"
                  />
                )}
                <div className="devotional-preview-body">
                  <p className="devotional-byline">
                    <time dateTime={entry.publishedDate}>{dateLabel(entry.publishedDate)}</time>
                    {entry.author && (
                      <>
                        {' '}
                        ·{' '}
                        <Link
                          className="il"
                          href={href({ author: String(entry.authorId), page: 1 })}
                        >
                          {entry.author}
                        </Link>
                      </>
                    )}
                  </p>
                  <h2>
                    {offline ? (
                      entry.title
                    ) : (
                      <a href={entry.sourceUrl} target="_blank" rel="noreferrer">
                        {entry.title}
                      </a>
                    )}
                  </h2>
                  {entry.theme && <p className="devotional-theme">{entry.theme}</p>}
                  <p className="devotional-excerpt">
                    {entry.excerpt || 'Open this devotional on Impactus to read more.'}
                  </p>
                  {!!entry.terms.length && (
                    <ul className="devotional-topics" aria-label={`Topics for ${entry.title}`}>
                      {entry.terms.map((term) => (
                        <li key={`${term.kind}-${term.id}`}>
                          <Link
                            className="devotional-topic"
                            href={href({ [term.kind]: term.id, page: 1 })}
                          >
                            {term.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  {!!entry.scripture.length && (
                    <details className="devotional-scripture">
                      <summary>Scripture references</summary>
                      {entry.scripture.map((reference) => (
                        <p key={reference}>
                          <ScriptureLinks text={reference} valid={references} />
                        </p>
                      ))}
                    </details>
                  )}
                  {saved && articles[entry.sourceUrl] ? (
                    <details className="devotional-reading">
                      <summary className="il">Read saved devotional</summary>
                      <p>
                        This article first appeared on{' '}
                        <a className="il" href={entry.sourceUrl} target="_blank" rel="noreferrer">
                          impactus.org
                        </a>
                        .
                      </p>
                      {articles[entry.sourceUrl].map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                    </details>
                  ) : offline ? (
                    <Link href="/downloads" className="il">
                      Save full devotionals when connected
                    </Link>
                  ) : null}
                  {!offline && (
                    <a
                      className="il devotional-inline-link"
                      href={entry.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Read full article on Impactus <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
          <nav className="devotional-pagination" aria-label="Devotional pages">
            <span>
              {formatNumber((page - 1) * pageSize + 1)}–
              {formatNumber(Math.min(page * pageSize, total))} of {formatNumber(total)}
            </span>
            <div>
              {page > 1 ? (
                <Link className="btn btn--secondary" href={href({ page: page - 1 })}>
                  Previous
                </Link>
              ) : (
                <button className="btn btn--secondary" disabled>
                  Previous
                </button>
              )}
              <span>
                Page {page} of {lastPage}
              </span>
              {page < lastPage ? (
                <Link className="btn btn--secondary" href={href({ page: page + 1 })}>
                  Next
                </Link>
              ) : (
                <button className="btn btn--secondary" disabled>
                  Next
                </button>
              )}
            </div>
          </nav>
        </>
      ) : (
        <div className="empty">
          <BookOpen size={26} />
          <h2>{libraryTotal ? 'No matching devotionals' : 'Start your devotional library'}</h2>
          <p>
            {libraryTotal
              ? 'Try a broader search or reset your filters.'
              : canImport
                ? 'Import previews from Impactus in Settings to browse by topic, scripture, date, and author.'
                : 'Devotionals will appear after a library operator imports previews.'}
          </p>
          <Link
            className="btn btn--primary"
            href={libraryTotal ? '/devotionals' : '/settings?tab=devotionals'}
          >
            {libraryTotal
              ? 'Reset filters'
              : canImport
                ? 'Set up devotional sources'
                : 'Preview settings'}
          </Link>
        </div>
      )}
      <p className="devotional-source-note">
        Devotionals from{' '}
        <a className="il" href="https://www.impactus.org/" target="_blank" rel="noreferrer">
          Impactus
        </a>
        .{' '}
        <Link className="il" href="/downloads">
          {offline ? 'View offline downloads' : 'Manage devotional downloads'}
        </Link>
      </p>
    </Page>
  )
}

Devotionals.layout = [AppLayout]
