import { latestNote } from '~/lib/notebook'
import { latestPlan, usePlanProgress } from '~/hooks/use_plan_progress'
import { resumeUrl } from '~/hooks/use_reader_workspace'
import { Head } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { ArrowRight, BookOpen } from 'lucide-react'
import { useStudy } from '~/hooks/use_study'
import { passageLabel } from '../../shared/reader_study.js'
import MarketingLayout from '~/layouts/marketing'

import PassageSearch, { type PassageBook } from '~/components/passage_search'

export default function Home({
  books,
  numbering,
}: {
  books: PassageBook[]
  numbering: Record<string, Record<string, number[]>>
}) {
  const { lastVisit: last, data } = useStudy()
  const plan = latestPlan(usePlanProgress().data)
  const note = latestNote(data)
  const translation = last?.translation ?? 'kjv'
  const byBook = new Map<string, Record<number, number[]>>()
  for (const [key, numbers] of Object.entries(numbering?.[translation] ?? {})) {
    const [id, chapter] = key.split(':')
    if (!byBook.has(id)) byBook.set(id, {})
    byBook.get(id)![Number(chapter)] = numbers
  }
  const catalog = books.map((book) => ({ ...book, chapterVerseNumbers: byBook.get(book.id) }))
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
              <PassageSearch books={catalog} translation={translation} />
            </div>
            <Link
              href={resumeUrl(last)}
              className="btn btn--primary bible-hero__cta"
              onPointerMove={(event) => {
                if (event.pointerType !== 'mouse') return
                const button = event.currentTarget
                const rect = button.getBoundingClientRect()
                const dx = (event.clientX - rect.left) / rect.width - 0.5
                const dy = (event.clientY - rect.top) / rect.height - 0.5
                button.style.setProperty('--pull-x', dx * 10 + 'px')
                button.style.setProperty('--pull-y', dy * 6 + 'px')
              }}
            >
              <span>
                {last
                  ? `Continue ${passageLabel(last.book, last.chapter, last.verse, last.endVerse)} · ${last.translation.toUpperCase()}`
                  : 'Read the Bible'}{' '}
                <ArrowRight size={17} aria-hidden="true" />
              </span>
            </Link>
            <p style={{ marginTop: 20 }}>
              <Link route="studyPlans.index" className="il">
                Explore study plans
              </Link>
              {' · '}
              <Link route="downloads" className="il">
                Offline downloads
              </Link>
            </p>
          </div>

          {plan || note ? (
            <aside className="bible-preview" aria-label="Continue studying">
              <div className="bible-preview__heading">
                <BookOpen size={22} aria-hidden="true" />
                Continue studying
              </div>
              <dl className="bible-preview__entries">
                {plan && (
                  <div>
                    <dt>Current plan</dt>
                    <dd>
                      <Link className="il" href={plan.href}>
                        {plan.title}
                      </Link>
                    </dd>
                  </div>
                )}
                {note && (
                  <div>
                    <dt>Recent note</dt>
                    <dd>
                      <Link className="il" href={note.href}>
                        {note.title.length > 90 ? note.title.slice(0, 90) + '…' : note.title}
                      </Link>
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Reading progress</dt>
                  <dd>
                    <Link className="il" href="/dashboard">
                      Open dashboard
                    </Link>
                  </dd>
                </div>
              </dl>
              <p className="bible-preview__source">Saved in this browser</p>
            </aside>
          ) : (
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
                Meanings from Behind the Name. Source links and uncertainty notes are included in
                the library.
              </p>
            </aside>
          )}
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
