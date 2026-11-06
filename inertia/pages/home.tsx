import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ArrowRight, BookOpen } from 'lucide-react'
import MarketingLayout from '~/layouts/marketing'

export default function Home() {
  return (
    <>
      <Head title="Explore the Bible">
        <meta
          name="description"
          content="Explore the people, places, and names of the Bible. Search the names library, follow Scripture references, and discover sourced name meanings."
        />
      </Head>
      <div className="bible-home">
        <section className="bible-hero" aria-labelledby="home-title">
          <div className="bible-hero__intro">
            <p className="bible-eyebrow">A companion for your study</p>
            <h1 id="home-title">Every name has a place in Scripture.</h1>
            <p className="bible-hero__description">
              Get to know the people and places of the Bible. Explore names, discover their
              meanings, and follow the references back to Scripture.
            </p>
            <Link route="names.index" className="btn btn--primary bible-hero__cta">
              Explore the names library <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>

          <aside className="bible-preview" aria-label="A preview of the names library">
            <div className="bible-preview__heading">
              <BookOpen size={22} strokeWidth={1.5} aria-hidden="true" />
              <span>The names library</span>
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
