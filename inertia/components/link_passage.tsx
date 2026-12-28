import { useEffect, useRef, useState } from 'react'
import { useResource } from '~/hooks/use_resource'
import type { ReaderChapter } from './study_reader'
import { readerPassage, type LinkPassage } from '~/lib/link_passages'
import type { ResolvedLink } from '~/lib/study_links'
import { passagePreview } from '../../shared/scripture_search.js'

function usePassage<T extends HTMLElement>(passage: LinkPassage) {
  const ref = useRef<T>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])

  const { start, end } = passage
  const { search } = new URL(passage.href, 'https://bible.local')
  const { data, error, retry } = useResource<Pick<ReaderChapter, 'verseDetails'>>(
    visible ? '/bible/chapter' + search : null
  )
  const verses = data?.verseDetails.filter(
    (v) => (!start || v.number >= start) && (!end || v.number <= end)
  )
  const passageText = verses?.map((v) => v.text).join(' ')
  return { ref, verses, passageText, error, retry }
}

function VersePreview({ passage }: { passage: LinkPassage }) {
  const { ref, passageText } = usePassage<HTMLSpanElement>(passage)
  return (
    <span ref={ref} className="notebook-verse" dir="auto">
      {passageText}
    </span>
  )
}

export function NotebookVerse({ href, quote }: { href: string; quote?: string }) {
  if (quote)
    return (
      <span className="notebook-verse" dir="auto">
        {quote}
      </span>
    )
  if (!href.startsWith('/bible?')) return null
  const passage = readerPassage(new URL(href, 'https://bible.local').searchParams, false)
  return passage && passage.translation !== 'esv' ? <VersePreview passage={passage} /> : null
}

export default function PassageText({
  passage,
  item,
  excerpt,
}: {
  passage: LinkPassage
  item: ResolvedLink
  excerpt: string
}) {
  const { start, end, translation, label, fallback } = passage
  const { ref, verses, passageText, error, retry } = usePassage<HTMLDivElement>(passage)
  const code = translation.toUpperCase()
  const showLabel =
    label &&
    label !== code &&
    label !== 'Jump to passage · ' + code &&
    label !== passageText &&
    (!verses || label !== passagePreview(verses))
  return (
    <div className="link-passage" ref={ref}>
      <small>
        {item.title === passage.title ? (
          item.href.startsWith('/bible?') ? (
            code
          ) : (
            <a className="il" href={passage.href}>
              Read in {code}
            </a>
          )
        ) : (
          <>
            <a className="il" href={passage.href}>
              {passage.title}
            </a>{' '}
            · {code}
          </>
        )}
      </small>
      {(error || verses) && showLabel && <p>{label}</p>}
      {(error || verses?.length === 0) && fallback && <blockquote>{fallback}</blockquote>}
      {error ? (
        <p role="status">
          Couldn’t load passage.{' '}
          <button className="il" onClick={retry}>
            Retry
          </button>
        </p>
      ) : !verses ? (
        <p>Loading passage…</p>
      ) : !verses.length ? (
        <p>Passage unavailable in this translation.</p>
      ) : passageText && excerpt.includes(passageText) ? null : (
        <blockquote cite={passage.href}>
          {verses.map(({ number, text }) => (
            <span key={number} dir="auto">
              {(!start || start !== end) && <sup>{number} </sup>}
              {text}
            </span>
          ))}
        </blockquote>
      )}
      {translation === 'esv' && !!verses?.length && (
        <small>
          (ESV) © 2001 Crossway ·{' '}
          <a className="il" href="/licenses/esv.txt">
            Copyright and usage
          </a>
        </small>
      )}
    </div>
  )
}
