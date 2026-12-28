import { formatNumber } from '../../shared/format_number.js'
import { useOriginParams } from '~/hooks/use_reading_origin'
import { useRef, useState } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { router } from '@inertiajs/react'
import { ArrowUpRight, Search } from 'lucide-react'
import type { browseReferences } from '../../app/services/bible_references.js'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import ReferenceModal, { referenceHref } from '~/components/reference_modal'

type Props = ReturnType<typeof browseReferences>

export default function Reference({
  categories,
  totalCategories,
  selectedCategory,
  passages,
  search,
  testament,
}: Props) {
  const [reference, setReference] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const origin = useOriginParams()
  const href = (category: string, filter = testament, query = search) =>
    `/reference?${new URLSearchParams({ ...origin, category, testament: filter, ...(query ? { search: query } : {}) })}`
  const showCategory = () => {
    heading.current?.focus({ preventScroll: true })
    if (window.matchMedia('(max-width: 720px)').matches) {
      heading.current?.scrollIntoView({ block: 'start' })
    }
  }

  return (
    <Page
      title="Topics"
      description="Follow a topic through Scripture. Explore related passages and read them in context."
    >
      <div className="reference-workspace">
        <aside className="reference-categories" aria-label="Bible categories">
          <div className="reference-categories__header">
            <h2>Categories</h2>
            <p className="names-meta">{totalCategories} topics to explore</p>
            <form
              role="search"
              className="reference-search"
              onSubmit={(event) => {
                event.preventDefault()
                const data = new FormData(event.currentTarget)
                router.get('/reference', {
                  ...origin,
                  search: String(data.get('search') ?? ''),
                  testament,
                })
              }}
            >
              <label className="names-search__field">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">Search categories</span>
                <input
                  key={search}
                  name="search"
                  type="search"
                  placeholder="Faith, prayer, hope…"
                  defaultValue={search}
                  maxLength={200}
                />
              </label>
              <button className="btn btn--secondary btn--sm" type="submit">
                Search
              </button>
              {search && (
                <Link
                  href={origin.from ? '/reference?from=' + origin.from : '/reference'}
                  className="btn btn--ghost btn--sm"
                >
                  Clear
                </Link>
              )}
            </form>
          </div>
          <nav className="reference-categories__list" aria-label="Categories">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={href(category.id)}
                preserveScroll
                onSuccess={showCategory}
                aria-current={selectedCategory?.id === category.id ? 'page' : undefined}
              >
                <span>{category.name}</span>
                <span
                  className="reference-category-count"
                  aria-label={`${formatNumber(category.count)} passages`}
                >
                  {formatNumber(category.count)}
                </span>
              </Link>
            ))}
            {!categories.length && <p className="names-meta">No categories found.</p>}
          </nav>
        </aside>

        <section className="reference-results" aria-labelledby="category-title">
          {selectedCategory ? (
            <>
              <header className="reference-results__header">
                <p className="tag">Topical cross-references · KJV</p>
                <h2 id="category-title" ref={heading} tabIndex={-1}>
                  {selectedCategory.name}
                </h2>
                <p>{selectedCategory.description}</p>
                <nav className="reference-filters" aria-label="Filter passages by testament">
                  {(
                    [
                      ['all', 'All Scripture'],
                      ['old', 'Old Testament'],
                      ['new', 'New Testament'],
                    ] as const
                  ).map(([value, label]) => (
                    <Link
                      key={value}
                      href={href(selectedCategory.id, value)}
                      preserveScroll
                      aria-current={testament === value ? 'page' : undefined}
                    >
                      {label}
                    </Link>
                  ))}
                </nav>
                <p className="names-meta" role="status">
                  {formatNumber(passages.length)} of {formatNumber(selectedCategory.count)} selected
                  passages
                </p>
              </header>
              <div className="reference-passages">
                {passages.map((passage) => (
                  <article
                    className="reference-passage"
                    key={passage.reference}
                    aria-label={passage.reference}
                  >
                    <header>
                      <h3>
                        <a
                          className="il"
                          href={referenceHref(passage.reference)}
                          aria-haspopup="dialog"
                          onClick={(event) => {
                            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                              return
                            event.preventDefault()
                            setReference(passage.reference)
                          }}
                        >
                          {passage.reference}
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </a>
                      </h3>
                      <span className="names-meta">{passage.testament}</span>
                    </header>
                    <div className="reference-passage__text">
                      {passage.verses.map((verse) => (
                        <p key={verse.number}>
                          <sup aria-label={`Verse ${verse.number}`}>{verse.number}</sup>
                          {verse.text}
                        </p>
                      ))}
                    </div>
                    {passage.relatedCategories.length > 0 && (
                      <p className="reference-related">
                        <span>Also in</span>
                        {passage.relatedCategories.map((category) => (
                          <Link
                            key={category.id}
                            href={href(category.id, 'all', '')}
                            preserveScroll
                            onSuccess={showCategory}
                            className="il"
                          >
                            {category.name}
                          </Link>
                        ))}
                      </p>
                    )}
                  </article>
                ))}
                {!passages.length && (
                  <div className="empty names-empty">
                    <h3>No passages in this testament</h3>
                    <p>Choose All Scripture to see this category’s references.</p>
                    <Link className="btn btn--secondary" href={href(selectedCategory.id, 'all')}>
                      Show all passages
                    </Link>
                  </div>
                )}
              </div>
              <p className="reference-note">
                Selected passages connected by topic, not an exhaustive list of every mention.
                Select a reference to read its full chapter.
              </p>
            </>
          ) : (
            <div className="empty names-empty">
              <h2 id="category-title">No matching categories</h2>
              <p>No categories match “{search}”. Try a topic such as love, prayer, or faith.</p>
              <Link
                href={origin.from ? '/reference?from=' + origin.from : '/reference'}
                className="btn btn--secondary"
              >
                Browse all categories
              </Link>
            </div>
          )}
        </section>
      </div>
      {reference && (
        <ReferenceModal key={reference} reference={reference} onClose={() => setReference(null)} />
      )}
    </Page>
  )
}

Reference.layout = [AppLayout]
