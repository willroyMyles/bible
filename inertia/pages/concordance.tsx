import { formatNumber } from '../../shared/format_number.js'
import { Link } from '@adonisjs/inertia/react'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import StrongEntryDetails from '~/components/strong_entry'
import type { ConcordanceProps } from '../../shared/strongs.js'
import '../css/strongs.css'

export default function Concordance(props: ConcordanceProps) {
  const {
    query,
    language,
    selected,
    entries,
    occurrences,
    total,
    page,
    pages,
    book,
    books,
    passage,
  } = props
  const origin: Record<string, string> = passage
    ? { passage: passage.label, translation: passage.translation }
    : {}
  const originFields = passage && (
    <>
      <input type="hidden" name="passage" value={passage.label} />
      <input type="hidden" name="translation" value={passage.translation} />
    </>
  )
  const href = (nextPage: number) => {
    const params = new URLSearchParams({ q: query, language, page: String(nextPage), ...origin })
    if (selected) params.set('id', selected.id)
    if (book) params.set('book', book)
    return `/concordance?${params}`
  }
  return (
    <Page
      title="Strong’s concordance"
      description="Follow a word from its original language through the KJV."
      actions={
        passage && (
          <Link className="btn btn--secondary" href={passage.href}>
            Return to {passage.label}
          </Link>
        )
      }
    >
      <div className="concordance">
        <form
          action="/concordance"
          method="get"
          className="strong-controls"
          role="search"
          aria-label="Search concordance"
        >
          <label className="field strong-search">
            Word or Strong’s number
            <input
              type="search"
              name="q"
              key={query}
              defaultValue={query}
              maxLength={200}
              placeholder="love, beginning, G25, H7225…"
            />
          </label>
          <label className="field">
            Language
            <select name="language" key={language} defaultValue={language}>
              <option value="">All languages</option>
              <option value="H">Hebrew & Aramaic</option>
              <option value="G">Greek</option>
            </select>
          </label>
          {originFields}
          <button className="btn btn--primary" type="submit">
            Search
          </button>
        </form>
        {selected ? (
          <div className="strong-detail-grid">
            <aside>
              <Link
                className="il"
                href={`/concordance?${new URLSearchParams({ q: query, language, ...origin })}`}
              >
                ← Dictionary results
              </Link>
              <StrongEntryDetails entry={selected} />
            </aside>
            <section aria-label="Verse occurrences">
              <div className="strong-results-header">
                <h2>In the Bible</h2>
                <span>{formatNumber(total)} verses</span>
              </div>
              <form action="/concordance" method="get" className="strong-controls">
                <input type="hidden" name="id" value={selected.id} />
                <input type="hidden" name="q" value={query} />
                <input type="hidden" name="language" value={language} />
                {originFields}
                <label className="field">
                  Bible book
                  <select name="book" key={book} defaultValue={book}>
                    <option value="">All books</option>
                    {books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({formatNumber(b.count)})
                      </option>
                    ))}
                  </select>
                </label>
                <button className="btn btn--secondary" type="submit">
                  Filter verses
                </button>
              </form>
              <p className="strong-muted">
                One result per tagged verse. Phrases below follow CrossWire’s KJV tagging, including
                words not separately translated.
              </p>
              <ol className="strong-occurrences">
                {occurrences.map((o) => (
                  <li key={o.reference}>
                    <Link className="il" href={o.href}>
                      {o.reference}
                    </Link>
                    <p className="strong-verse-preview">{o.text}</p>
                    <p className="strong-muted">
                      Tagged wording: {o.phrases.join(' · ')}
                      {o.sourceDiffers && ' · Source wording differs from the reader’s KJV.'}
                    </p>
                  </li>
                ))}
              </ol>
              {!total && (
                <p className="strong-empty">
                  No tagged verses match this selection. Try all books. Some dictionary entries have
                  no tags in this KJV edition.
                </p>
              )}
            </section>
          </div>
        ) : (
          <section aria-label="Dictionary results">
            <div className="strong-results-header">
              <h2>{query ? `Results for “${query}”` : 'Browse the dictionary'}</h2>
              <span role="status">{formatNumber(total)} entries</span>
            </div>
            <p className="strong-muted">
              Search English renderings, definitions, original words, transliterations, or an exact
              H/G number. STEPBible senses, glosses, and parts of speech are also searchable.
            </p>
            <ul className="strong-entry-list">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <Link
                    href={`/concordance?${new URLSearchParams({ id: entry.id, q: query, language, ...origin })}`}
                  >
                    <span className="strong-entry-id">{entry.id}</span>
                    <div>
                      <h3>
                        <bdi>{entry.lemma}</bdi>{' '}
                        <span>
                          {entry.transliteration}
                          {entry.pronunciation && ` · ${entry.pronunciation}`}
                        </span>
                      </h3>
                      <p>{[entry.derivation, entry.definition].filter(Boolean).join(' ')}</p>
                      <small>
                        {entry.language} · {formatNumber(entry.verseCount)} tagged KJV verses
                        {' · '}
                        {entry.dictionarySource === 'stepbible'
                          ? 'STEPBible'
                          : 'Open Scriptures + STEPBible'}
                      </small>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            {!total && (
              <div className="strong-empty">
                <h2>No entries found</h2>
                <p>Try a shorter word, remove the language filter, or use a number such as G25.</p>
                <Link className="il" href="/concordance">
                  Browse all entries
                </Link>
              </div>
            )}
          </section>
        )}
        <nav className="strong-pagination" aria-label="Concordance pagination">
          {page > 1 && (
            <Link className="btn btn--secondary" href={href(page - 1)}>
              Previous page
            </Link>
          )}
          <span>
            Page {formatNumber(page)} of {formatNumber(pages)}
          </span>
          {page < pages && (
            <Link className="btn btn--secondary" href={href(page + 1)}>
              Next page
            </Link>
          )}
        </nav>
        <details className="strong-sources">
          <summary>Sources & coverage</summary>
          <p>
            18,085 searchable entries include STEPBible’s brief lexicon senses, glosses, and parts
            of speech, with 3,888 entries beyond our historical dictionary. Definitions are bundled
            locally; word study does not require a live API connection.{' '}
            <a className="il" href="/licenses/stepbible.txt">
              STEPBible attribution & changes
            </a>
            .
          </p>
          <p>
            14,197 historical dictionary entries from{' '}
            <a className="il" href="https://github.com/openscriptures/strongs">
              Open Scriptures
            </a>{' '}
            (CC-BY-SA), with verse tagging from{' '}
            <a className="il" href="https://gitlab.com/crosswire-bible-society/kjv">
              CrossWire KJV
            </a>
            . Search covers all 31,102 numbered KJV verses; headings and colophons are excluded.
            Counts represent distinct tagged verses, not the number of original-language word
            tokens.
          </p>
          <p>
            Inline links are available for 30,247 verses whose ordered words match our KJV. The
            other 855 use a separate source-wording view. A phrase can link to multiple entries; an
            English word can represent different original words in different contexts. Other
            translations do not inherit KJV word links.
          </p>
          <a className="il" href="/licenses/strongs-sources.txt">
            Source attribution & license notices
          </a>
        </details>
      </div>
    </Page>
  )
}
Concordance.layout = [AppLayout]
