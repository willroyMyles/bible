import AddToChain from '~/components/link_dialog'
import { crossLink, crossAnchor } from '~/lib/study_links'
import { formatNumber } from '../../shared/format_number.js'
import { useOriginParams } from '~/hooks/use_reading_origin'
import { useState } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { router } from '@inertiajs/react'
import { ArrowRight, Search } from 'lucide-react'
import type { browseReferenceList } from '../../app/services/bible_cross_references.js'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import ReferenceModal, { referenceHref } from '~/components/reference_modal'
import useReferenceHistory from '~/hooks/use_reference_history'
import ReferenceTabs from '~/components/reference_tabs'
import ReferenceExplorer from '~/components/reference_explorer'

type Props = ReturnType<typeof browseReferenceList>

export default function CrossReferences({
  query,
  source,
  error,
  testament,
  total,
  filteredTotal,
  passages,
  page,
  totalPages,
  filters,
  ...selection
}: Props) {
  const [preview, setPreview] = useState<string | null>(null)
  const { history, remember } = useReferenceHistory()
  const origin = useOriginParams()
  const href = (verse = query, filter = testament, nextPage = 1) =>
    `/cross-references?${new URLSearchParams({ ...origin, ...filters, verse, testament: filter, page: String(nextPage) })}`
  const openPassage = (reference: string, label: string) => (
    <a
      className="il"
      href={referenceHref(reference)}
      aria-haspopup="dialog"
      onClick={(event) => {
        remember(reference, 'passage')
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        setPreview(reference)
      }}
    >
      {label}
    </a>
  )

  return (
    <Page
      title="Cross References"
      description="See how Scripture connects. Start with a verse and follow its connections through the Bible."
    >
      <ReferenceTabs
        filters={filters}
        view="cross"
        query={query}
        selectedBook={selection.selectedBook}
        selectedChapter={selection.selectedChapter}
      />
      <div className="reference-lookup">
        <h2>Start with a verse</h2>
        <p className="names-meta">Connections across all 66 books</p>
        <form
          className="reference-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            router.get(
              '/cross-references',
              { ...origin, ...filters, verse: String(data.get('verse') ?? '') },
              {
                preserveState: true,
                onSuccess: (result) => {
                  const selected = (result.props as unknown as Props).source
                  if (selected) remember(selected.reference, 'connections')
                },
              }
            )
          }}
        >
          <label className="names-search__field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Bible verse</span>
            <input
              key={query}
              name="verse"
              type="search"
              defaultValue={query}
              placeholder="Enter a Bible verse"
              maxLength={100}
              required
              aria-describedby={error ? 'verse-error' : undefined}
              aria-invalid={!!error}
            />
          </label>
          <button className="btn btn--secondary btn--sm" type="submit">
            Find connections
          </button>
        </form>
      </div>
      <ReferenceExplorer
        filters={filters}
        selection={selection}
        query={query}
        view="cross"
        showBooks
        onVerse={(reference) => remember(reference, 'connections')}
        onPreview={(reference) => {
          remember(reference, 'passage')
          setPreview(reference)
        }}
      />
      <div className="reference-workspace">
        <aside className="reference-categories" aria-label="Find cross references">
          <div className="reference-categories__header">
            <h2>Recent references</h2>
            <p className="names-meta">Last 10 · Saved in this browser</p>
          </div>
          <nav className="reference-categories__list" aria-label="Recent references">
            {history.map((entry) =>
              entry.kind === 'passage' ? (
                <span key={entry.reference} className="reference-history-passage">
                  {openPassage(entry.reference, entry.reference)}
                </span>
              ) : (
                <Link
                  key={entry.reference}
                  href={href(entry.reference, 'all')}
                  onClick={() => remember(entry.reference, 'connections')}
                  aria-current={query === entry.reference ? 'page' : undefined}
                >
                  {entry.reference}
                </Link>
              )
            )}
            {!history.length && (
              <p className="names-meta reference-history-empty">
                References you search or open will appear here.
              </p>
            )}
          </nav>
          <p className="cross-reference-about names-meta">
            Explore quotations, shared language, and related themes. A cross-reference is a study
            connection, not always a direct quotation.
          </p>
        </aside>
        <section className="reference-results" aria-labelledby="connections-title">
          {source ? (
            <>
              <header className="reference-results__header">
                <p className="tag">Starting verse · KJV</p>
                <h2 id="connections-title">{source.reference}</h2>
                <blockquote className="cross-reference-source">{source.text}</blockquote>
                <p className="reference-related">
                  {openPassage(source.reference, 'Read this chapter')}
                </p>
                <nav className="reference-filters" aria-label="Filter connections by testament">
                  {(
                    [
                      ['all', 'All Scripture'],
                      ['old', 'Old Testament'],
                      ['new', 'New Testament'],
                    ] as const
                  ).map(([value, label]) => (
                    <Link
                      key={value}
                      href={href(query, value)}
                      preserveScroll
                      aria-current={testament === value ? 'page' : undefined}
                    >
                      {label}
                    </Link>
                  ))}
                </nav>
                <p className="names-meta" role="status">
                  {formatNumber(filteredTotal)} {filteredTotal === 1 ? 'connection' : 'connections'}
                  {testament !== 'all' ? ` of ${formatNumber(total)}` : ''} · Ranked by community
                  votes
                </p>
              </header>
              <div className="reference-passages">
                {passages.map((passage) => (
                  <article
                    className="reference-passage"
                    id={crossAnchor(passage.reference, passage.direction)}
                    key={passage.reference}
                    aria-label={passage.reference}
                  >
                    <header>
                      <h3>
                        {passage.chapters.length === 1
                          ? openPassage(passage.chapters[0].reference, passage.reference)
                          : passage.reference}
                      </h3>
                      <span className="names-meta">
                        {passage.testament} · {passage.direction} · {passage.votes} votes
                      </span>
                    </header>
                    <div className="reference-passage__text">
                      {passage.verses.map((verse) => (
                        <p key={verse.reference}>
                          <sup aria-label={verse.reference}>{verse.number}</sup>
                          {verse.text}
                        </p>
                      ))}
                    </div>
                    {passage.verseCount > passage.verses.length && (
                      <p className="names-meta">
                        Showing the first {passage.verses.length} of{' '}
                        {formatNumber(passage.verseCount)} verses.
                      </p>
                    )}
                    <div className="reference-related">
                      <AddToChain
                        target={crossLink(
                          source.reference,
                          passage.reference,
                          passage.direction,
                          passage.verses.map((v) => v.text).join(' '),
                          { ...filters, testament, page }
                        )}
                      />
                      {passage.chapters.map((chapter) => (
                        <span key={chapter.reference}>
                          {openPassage(
                            chapter.reference,
                            passage.chapters.length === 1
                              ? 'Read in context'
                              : `Read ${chapter.label}`
                          )}
                        </span>
                      ))}
                      <Link
                        className="il"
                        href={href(passage.firstReference, 'all')}
                        onClick={() => remember(passage.firstReference, 'connections')}
                      >
                        Explore connections from {passage.firstReference}{' '}
                        <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
                {!passages.length && (
                  <div className="empty names-empty">
                    <h3>
                      {total
                        ? 'No connections in this testament'
                        : 'No cross-references in this dataset'}
                    </h3>
                    <p>
                      {total
                        ? 'Try All Scripture to see the connected passages.'
                        : 'Try another verse. This collection does not list a connection for every verse.'}
                    </p>
                    {total > 0 && (
                      <Link className="btn btn--secondary" href={href(query, 'all')}>
                        Show all connections
                      </Link>
                    )}
                  </div>
                )}
              </div>
              {totalPages > 1 && (
                <nav className="cross-reference-pagination" aria-label="Connection pages">
                  {page > 1 ? (
                    <Link
                      className="btn btn--secondary btn--sm"
                      href={href(query, testament, page - 1)}
                    >
                      Previous
                    </Link>
                  ) : (
                    <span />
                  )}
                  <span className="names-meta">
                    Page {formatNumber(page)} of {formatNumber(totalPages)}
                  </span>
                  {page < totalPages ? (
                    <Link
                      className="btn btn--secondary btn--sm"
                      href={href(query, testament, page + 1)}
                    >
                      Next
                    </Link>
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </>
          ) : (
            <div className="empty names-empty">
              <h2 id="connections-title">
                {selection.selectedBook && !error
                  ? 'Explore the referenced books above'
                  : 'Find a Bible verse'}
              </h2>
              <p id={error ? 'verse-error' : undefined} role={error ? 'alert' : undefined}>
                {error ??
                  (selection.selectedBook
                    ? 'Choose a chapter and verse to narrow the connections, or open a referenced book to read its passages.'
                    : 'Choose a book above or search for a verse to see its connections through Scripture.')}
              </p>
            </div>
          )}
          <p className="reference-note">
            Cross-reference data from{' '}
            <a
              className="il"
              href="https://www.openbible.info/labs/cross-references/"
              target="_blank"
              rel="noreferrer"
            >
              OpenBible.info
            </a>
            , via{' '}
            <a
              className="il"
              href="https://github.com/trekhleb/bible-cross-references"
              target="_blank"
              rel="noreferrer"
            >
              trekhleb/bible-cross-references
            </a>{' '}
            ·{' '}
            <a
              className="il"
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY 4.0
            </a>
            . Verse text is KJV.
          </p>
        </section>
      </div>
      {preview && (
        <ReferenceModal key={preview} reference={preview} onClose={() => setPreview(null)} />
      )}
    </Page>
  )
}

CrossReferences.layout = [AppLayout]
