import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ArrowRight, BookOpen } from 'lucide-react'
import { useStudy } from '~/hooks/use_study'
import { passageLabel } from '../../shared/reader_study.js'
import MarketingLayout from '~/layouts/marketing'

import PassageSearch, { type PassageBook } from '~/components/passage_search'

export default function Home({ books }: { books: PassageBook[] }) {
  const { data } = useStudy()
  const last = data.history[0]
  return (
    <>
      <Head title="Explore the Bible">
        <meta
          name="description"
          content="Read Scripture, explore the people and places of the Bible, and keep your study notes together."
        />
      </Head>
      <div className="bible-home">
        <section className="bible-hero" aria-labelledby="home-title">
          <div className="bible-hero__intro">
            <h1 id="home-title">Read the Bible in context.</h1>
            <p className="bible-hero__description">
              Follow a passage through Scripture, explore its people and places, and keep your notes
              alongside the text.
            </p>
            <div className="home-passage">
              <PassageSearch books={books} translation={last?.translation ?? 'kjv'} />
            </div>
            <Link route="bible.index" className="btn btn--primary bible-hero__cta">
              {last
                ? `Continue ${passageLabel(last.book, last.chapter, last.verse, last.endVerse)} · ${last.translation.toUpperCase()}`
                : 'Read the Bible'}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <p style={{ marginTop: 20 }}>
              <Link route="studyPlans.index" className="il">
                Explore study plans
              </Link>
            </p>
          </div>

          <aside className="bible-preview" aria-label="A preview of the names library">
            <div className="bible-preview__heading">
              <BookOpen size={22} strokeWidth={1.5} aria-hidden="true" />
              <span>
                <Link route="names.index" className="il">
                  Explore the names library
                </Link>
              </span>
            </div>
            <p className="bible-preview__caption">A few names to begin with</p>
            <dl className="bible-preview__entries">
              <div>
                <dt>Abraham</dt>
                <dd>Possibly: father of many.</dd>
              </div>
              <div>
                <dt>Ruth</dt>
                <dd>Possibly: female friend.</dd>
              </div>
              <div>
                <dt>Samuel</dt>
                <dd>Name of God; alternatively interpreted as God has heard.</dd>
              </div>
            </dl>
            <p className="bible-preview__source">
              Meanings from Behind the Name. Source links and uncertainty notes are included in the
              library.
            </p>
          </aside>
        </section>

        <section className="bible-guide" aria-labelledby="guide-title">
          <div>
            <p className="bible-eyebrow">Look closer</p>
            <h2 id="guide-title">A starting point for deeper study.</h2>
          </div>
          <dl className="bible-guide__list">
            <div>
              <dt>Find a name</dt>
              <dd>
                Search people, places, nations, and other names across the Old and New Testaments.
              </dd>
            </div>
            <div>
              <dt>Explore its meaning</dt>
              <dd>
                Read sourced name meanings, with clear notes when an origin is uncertain or
                unverified.
              </dd>
            </div>
            <div>
              <dt>Follow the references</dt>
              <dd>
                See where a name appears in the Bible and use the references to guide your reading.
              </dd>
            </div>
          </dl>
        </section>
        <footer className="bible-home__footer">
          <span>Bible</span>
          <span>People. Places. Scripture.</span>
        </footer>
      </div>
    </>
  )
}

Home.layout = [MarketingLayout]
