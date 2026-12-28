import { useContext } from 'react'
import { ReaderSession } from '~/hooks/use_update_toast'
import { useOffline } from '~/hooks/use_offline'
import { formatNumber } from '../../shared/format_number.js'
import type { JSONDataTypes } from '@adonisjs/core/types/transformers'
import { useState } from 'react'
import { router } from '@inertiajs/react'
import { Form, Link } from '@adonisjs/inertia/react'
import { BookOpen, RefreshCw, Search } from 'lucide-react'
import type { HebrewName } from '../../shared/hebrew_names'
import { HebrewNames, HebrewSource } from '~/components/hebrew_names'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import ReferenceModal, { referenceHref } from '~/components/reference_modal'

type Props = {
  names: {
    id: number
    name: string
    data: Record<string, JSONDataTypes>
    hebrew: HebrewName[]
    meaning: { text: string; sources: string[] } | null
  }[]
  total: number
  filteredTotal: number
  page: number
  lastPage: number
  search: string
  exact: boolean
  importedAt: string | null
  databaseError: boolean
  translation: string | null
}

function matchReason(record: Props['names'][number], search: string, exact: boolean) {
  const term = search.toLowerCase()
  if (!term || term === record.name.toLowerCase()) return null
  const hebrew = /[\u05d0-\u05ea]/.test(term)
  if (exact) return hebrew ? 'Matched in Hebrew spelling' : 'Matched in transliteration'
  const contains = (value: unknown) =>
    typeof value === 'string' && value.toLowerCase().includes(term)
  if (contains(record.name)) return null
  if (term === 'issac' && record.name.toLowerCase() === 'isaac') return 'Suggested spelling'
  if (contains(record.data.description)) return 'Matched in description'
  if (contains(record.meaning?.text)) return 'Matched in meaning'
  if (record.hebrew.some((form) => contains(form.meaning))) return 'Matched in Hebrew meaning'
  if (
    record.hebrew.some(
      (form) =>
        contains(form.transliteration?.replaceAll('.', '')) || contains(form.transliteration)
    )
  ) {
    return 'Matched in transliteration'
  }
  if (hebrew && record.hebrew.length) return 'Matched in Hebrew spelling'
  if (Array.isArray(record.data.refs)) {
    const ref = record.data.refs.find(contains)
    if (ref) return `Reference · ${ref}`
  }
  if (contains(record.data.aliasOf)) return 'Matched in alias'
  if (contains(record.data.category)) return 'Matched in category'
  return 'Matched in source details'
}

function MatchReason({
  record,
  search,
  exact,
}: {
  record: Props['names'][number]
  search: string
  exact: boolean
}) {
  const reason = matchReason(record, search, exact)
  return reason && <span className="names-detail">{reason}</span>
}

export function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (Array.isArray(value)) return value.map(displayValue).join('; ')
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([key, entry]) => `${key}: ${displayValue(entry)}`)
      .join(' · ')
  }
  return String(value)
}

export function titleCase(value: unknown) {
  return displayValue(value)
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function testamentLabel(value: unknown) {
  return value === 'old'
    ? 'Old Testament'
    : value === 'new'
      ? 'New Testament'
      : value === 'both'
        ? 'Old & New'
        : 'Unknown'
}

function References({
  value,
  onSelect,
}: {
  value: unknown
  onSelect: (reference: string) => void
}) {
  const [open, setOpen] = useState(false)
  const refs = Array.isArray(value)
    ? value.filter((ref): ref is string => typeof ref === 'string')
    : []
  if (!refs.length) return <>—</>
  const referenceLink = (reference: string) => (
    <a
      className="il"
      href={referenceHref(reference)}
      aria-haspopup="dialog"
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onSelect(reference)
      }}
    >
      {reference}
    </a>
  )
  return (
    <details className="names-references" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        {formatNumber(refs.length)} {refs.length === 1 ? 'reference' : 'references'}
      </summary>
      {!open && <p className="names-meta">{referenceLink(refs[0])}</p>}
      {open && (
        <ul aria-label="Bible references">
          {refs.map((ref, index) => (
            <li key={`${index}-${ref}`}>{referenceLink(ref)}</li>
          ))}
        </ul>
      )}
    </details>
  )
}

export default function Names(props: Props) {
  const offline = useOffline()
  const { canImport } = useContext(ReaderSession)
  const [reference, setReference] = useState<string | null>(null)
  const {
    names,
    total,
    filteredTotal,
    page,
    lastPage,
    search,
    exact,
    importedAt,
    databaseError,
    translation,
  } = props
  const goToPage = (nextPage: number) =>
    router.get(
      '/names',
      { search, page: nextPage, ...(exact && { match: 'exact' }) },
      { preserveState: true, preserveScroll: true }
    )

  return (
    <Page
      title="Names"
      description="Explore Bible names, their Hebrew spellings, and suggested meanings."
      actions={
        canImport &&
        !offline && (
          <Form route="names.sync">
            {({ processing }) => (
              <button
                className="btn btn--primary"
                type="submit"
                disabled={processing || databaseError}
              >
                <RefreshCw size={15} />
                {processing ? 'Syncing…' : 'Sync names'}
              </button>
            )}
          </Form>
        )
      }
    >
      <p className="atlas-names-link">
        <Link className="il" href="/atlas">
          Explore the study atlas
        </Link>{' '}
        · Cited people, dictionary articles, family connections, maps, and timelines.
      </p>
      {databaseError ? (
        <div className="panel" role="alert">
          <h2 className="section__title">Names are temporarily unavailable</h2>
          <p className="page__description">
            We couldn’t connect to the names library. Please try again shortly.
          </p>
          <button className="btn btn--secondary names-retry" onClick={() => router.reload()}>
            Try again
          </button>
        </div>
      ) : (
        <section className="names-panel" aria-label="Bible names">
          <div className="names-toolbar">
            <div>
              <strong>
                {formatNumber(total)} names
                {translation && <span className="names-translation">{translation}</span>}
              </strong>
              <p className="names-meta">
                {importedAt
                  ? `Last saved ${new Date(importedAt).toLocaleDateString()}`
                  : 'Your names library'}
              </p>
            </div>
            <form
              className="names-search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault()
                const data = new FormData(event.currentTarget)
                router.get(
                  '/names',
                  {
                    search: String(data.get('search') ?? ''),
                    ...(data.get('match') === 'exact' && { match: 'exact' }),
                  },
                  { preserveState: true }
                )
              }}
            >
              <label className="names-search__field">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">
                  Search names in English or Hebrew, meanings, and source details
                </span>
                <input
                  key={search}
                  name="search"
                  type="search"
                  placeholder="Search English or Hebrew…"
                  dir="auto"
                  defaultValue={search}
                  maxLength={200}
                />
              </label>
              <select
                key={String(exact)}
                name="match"
                aria-label="Search scope"
                className="btn btn--secondary btn--sm"
                defaultValue={exact ? 'exact' : 'all'}
              >
                <option value="all">All details</option>
                <option value="exact">Exact name</option>
              </select>
              <button type="submit" className="btn btn--secondary btn--sm">
                Search
              </button>
              {(search || exact) && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => router.get('/names')}
                >
                  Clear
                </button>
              )}
            </form>
          </div>
          {names.length > 0 ? (
            <>
              <div
                className="names-table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Names table, scroll horizontally for more details"
              >
                <table className="names-table">
                  <caption className="sr-only">
                    Bible names and details from the source response, sorted alphabetically
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Hebrew name &amp; meaning</th>
                      <th scope="col">Meaning</th>
                      <th scope="col">Category</th>
                      <th scope="col">Testament</th>
                      <th scope="col">Description</th>
                      <th scope="col" className="names-verses">
                        Verses
                      </th>
                      <th scope="col">References</th>
                    </tr>
                  </thead>
                  <tbody>
                    {names.map((record) => (
                      <tr key={record.id}>
                        <th scope="row">
                          <Link className="il" href={`/names/${record.id}`}>
                            {record.name}
                          </Link>
                          <MatchReason record={record} search={search} exact={exact} />
                          {Boolean(record.data.gender || record.data.subtype) && (
                            <span className="names-detail">
                              {[record.data.gender, record.data.subtype]
                                .filter(Boolean)
                                .map(titleCase)
                                .join(' · ')}
                            </span>
                          )}
                          {typeof record.data.aliasOf === 'string' && record.data.aliasOf && (
                            <span className="names-detail">
                              Alias of {displayValue(record.data.aliasOf)}
                            </span>
                          )}
                        </th>
                        <td className="names-hebrew-cell">
                          <HebrewNames forms={record.hebrew} note={record.meaning?.text} />
                        </td>
                        <td className="names-meaning">
                          {record.meaning ? (
                            <>
                              {record.meaning.text}
                              <span className="names-detail">
                                {record.meaning.sources.map((url, index) => (
                                  <a
                                    key={url}
                                    className="il names-meaning-source"
                                    href={url}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {index === 0 ? 'Behind the Name' : `Related entry ${index}`}
                                  </a>
                                ))}
                              </span>
                            </>
                          ) : (
                            <span className="names-meta">No Behind the Name entry</span>
                          )}
                        </td>
                        <td className="names-category">{titleCase(record.data.category)}</td>
                        <td className="names-testament">{testamentLabel(record.data.testament)}</td>
                        <td className="names-description">
                          {displayValue(record.data.description)}
                        </td>
                        <td className="names-verses">
                          {typeof record.data.verseCount === 'number'
                            ? formatNumber(record.data.verseCount)
                            : '—'}
                        </td>
                        <td>
                          <References value={record.data.refs} onSelect={setReference} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="names-pagination">
                <span>
                  {formatNumber((page - 1) * 50 + 1)}–
                  {formatNumber(Math.min(page * 50, filteredTotal))} of{' '}
                  {formatNumber(filteredTotal)}
                  {search ? (filteredTotal === 1 ? ' match' : ' matches') : ' names'}
                </span>
                <div>
                  <button
                    className="btn btn--secondary btn--sm"
                    disabled={page <= 1}
                    onClick={() => goToPage(page - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    Page {page} of {lastPage}
                  </span>
                  <button
                    className="btn btn--secondary btn--sm"
                    disabled={page >= lastPage}
                    onClick={() => goToPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="empty names-empty">
              <div className="empty__mark">
                <BookOpen size={22} />
              </div>
              <h2>{search ? 'No matching names' : 'Start your names library'}</h2>
              <p>
                {search
                  ? exact
                    ? `No name matches “${search}” exactly. Try searching all details.`
                    : `No names or details match “${search}”. Try another search.`
                  : canImport
                    ? 'Sync names from BibleAsk to build your library.'
                    : 'A library operator can import the names collection from BibleAsk.'}
              </p>
            </div>
          )}
        </section>
      )}
      {reference && (
        <ReferenceModal key={reference} reference={reference} onClose={() => setReference(null)} />
      )}
      <p className="names-source">
        Names and references:{' '}
        <a
          className="il"
          href="https://bibleask.org/wp-json/bibleask-labs/v1/names"
          target="_blank"
          rel="noreferrer"
        >
          BibleAsk names
        </a>
        {' · '}Meanings:{' '}
        <a
          className="il"
          href="https://www.behindthename.com/names/usage/biblical"
          target="_blank"
          rel="noreferrer"
        >
          Behind the Name
        </a>
        . Personal-name matches only. <HebrewSource />
      </p>
    </Page>
  )
}

Names.layout = [AppLayout]
