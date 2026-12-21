import { useEffect, type RefObject } from 'react'
import { router } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { useResource } from '~/hooks/use_resource'
import { useStudy } from '~/hooks/use_study'
import { esvReading, esvUrl } from '../../shared/esv.js'
import { passageUrl } from '../../shared/reader_study.js'
import type { ReaderChapter } from './study_reader'
import TranslationPicker from './translation_picker'

export type EsvChapter = Pick<
  ReaderChapter,
  | 'selectedBook'
  | 'chapter'
  | 'verse'
  | 'endVerse'
  | 'previous'
  | 'next'
  | 'translationName'
  | 'esvEnabled'
> & { translation: 'esv' }

export default function EsvReader({
  chapter: c,
  onShowBooks,
  readerRef,
  headingRef,
}: {
  chapter: EsvChapter
  onShowBooks: () => void
  readerRef: RefObject<HTMLElement | null>
  headingRef: RefObject<HTMLHeadingElement | null>
}) {
  const { selectedBook: book, chapter, verse, endVerse } = c
  // The reader's bundled reference system ends 3 John at verse 14.
  const bundledVerse = (number?: number) => (book.id === '3-john' && number === 15 ? 14 : number)
  const reading = esvReading(book.id, chapter, verse)
  const {
    data: { preferences },
  } = useStudy()
  const { data, error, retry } = useResource<{
    introduction: string
    verseDetails: { number: number; text: string }[]
  }>(
    c.esvEnabled
      ? `/bible/chapter?book=${book.id}&chapter=${chapter}&translation=esv&verse=${verse ?? 1}`
      : null
  )
  useEffect(() => {
    if (data && verse)
      document.getElementById('verse-' + verse)?.scrollIntoView({ block: 'center' })
  }, [data, verse])
  const missing =
    data &&
    [verse, endVerse].some(
      (number) => number && !data.verseDetails.some((entry) => entry.number === number)
    )
  const navigation = (direction: 'previous' | 'next') => {
    const start = reading[direction]
    const link = c[direction]
    const label = direction === 'previous' ? 'Previous' : 'Next'
    if (start)
      return (
        <Link href={passageUrl(book.id, chapter, 'esv', start)}>
          <span>
            <small>{label} passage</small>
            {esvReading(book.id, chapter, start).reference}
          </span>
        </Link>
      )
    return link ? (
      <Link href={link.href + '&translation=esv'} aria-label={`${label} chapter: ${link.label}`}>
        <span>
          <small>{label} chapter</small>
          {link.label}
        </span>
      </Link>
    ) : (
      <span />
    )
  }
  return (
    <div className="study-reader-shell">
      <article
        className="bible-reading study-reading"
        ref={readerRef}
        aria-labelledby="chapter-title"
      >
        <div className="study-reader-header">
          <div className="study-reader-toolbar">
            <TranslationPicker
              chapterLabel={c.selectedBook.name + ' ' + c.chapter}
              onShowBooks={onShowBooks}
              value="esv"
              onChange={(code) =>
                router.visit(
                  passageUrl(book.id, chapter, code, bundledVerse(verse), bundledVerse(endVerse))
                )
              }
            />
          </div>
        </div>
        <div className="bible-reading__content">
          <header className="bible-reading__header">
            <p className="tag">English Standard Version · Online</p>
            <h2 id="chapter-title" ref={headingRef} tabIndex={-1}>
              {reading.reference}
            </h2>
            <p>
              <a
                className="il"
                target="_blank"
                rel="noopener noreferrer"
                href={esvUrl(book.id, chapter, verse, endVerse)}
              >
                Read on ESV.org ↗
              </a>
            </p>
          </header>
          {!c.esvEnabled ? (
            <p>
              In-app ESV reading is unavailable. Open this passage on ESV.org or choose another
              translation.
            </p>
          ) : error ? (
            <div role="alert">
              <p>The ESV could not be loaded.</p>
              <button onClick={retry}>Try again</button>
            </div>
          ) : !data ? (
            <p role="status">Loading ESV…</p>
          ) : (
            <>
              {missing && (
                <p role="status">
                  Part of the selected passage is outside this reading or omitted in the ESV.
                </p>
              )}
              <div
                className="bible-verses study-verses"
                data-font={preferences.font}
                style={{ fontSize: preferences.fontSize, lineHeight: preferences.lineHeight }}
              >
                {data.introduction && <p>{data.introduction}</p>}
                {data.verseDetails.map(({ number, text }) => (
                  <p
                    key={number}
                    id={`verse-${number}`}
                    className={
                      verse && number >= verse && number <= (endVerse ?? verse)
                        ? 'study-verse bible-verse--highlighted'
                        : 'study-verse'
                    }
                  >
                    <sup>{number}</sup>
                    {text}
                  </p>
                ))}
              </div>
              <p className="bible-reading__source">
                (
                <a className="il" href="https://www.esv.org/">
                  ESV
                </a>
                ) © 2001 Crossway ·{' '}
                <a className="il" href="/licenses/esv.txt">
                  Copyright and usage
                </a>
              </p>
            </>
          )}
          <nav className="bible-reading__pagination" aria-label="Chapter navigation">
            {navigation('previous')}
            <span />
            {navigation('next')}
          </nav>
        </div>
      </article>
    </div>
  )
}
