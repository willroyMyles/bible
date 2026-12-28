import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useResource } from '~/hooks/use_resource'
import { captureReadingPosition } from '~/lib/reading_position'
import type { ReaderChapter } from './study_reader'
import type { VerseWord } from '../../shared/strongs.js'
import type { WordSelection } from './strong_word_study'

export function useWordGuide(
  chapter: ReaderChapter,
  enabled: boolean,
  reader: RefObject<HTMLElement | null>
) {
  // Word rows can arrive after a deep link or saved position has already scrolled into view.
  const restore = useRef<ReturnType<typeof captureReadingPosition>>(undefined)
  const result = useResource<{ words: VerseWord[][] }>(
    enabled
      ? `/concordance/chapter?book=${chapter.selectedBook.id}&chapter=${chapter.chapter}`
      : null,
    () => {
      restore.current = captureReadingPosition(reader.current)
    }
  )
  useLayoutEffect(() => {
    restore.current?.()
    restore.current = undefined
  }, [result.data])
  return result
}

export default function WordGuide({
  words,
  reference,
  translation,
  onSelect,
}: {
  words?: VerseWord[]
  reference: string
  translation: string
  onSelect: (word: WordSelection) => void
}) {
  if (!words?.length)
    return <small className="word-guide-empty">No matching words for this verse.</small>
  return (
    <span className="word-guide" role="group" aria-label={`Word guide for ${reference}`} dir="ltr">
      {words.map((word, index) => {
        const greek = word.language === 'greek'
        const id = word.id
        const meaning =
          word.gloss && /[\p{L}\p{N}]/u.test(word.gloss)
            ? word.gloss
            : word.parsing?.includes('Direct object marker')
              ? 'Object marker'
              : 'No separate gloss'
        const content = (
          <>
            <strong>{meaning}</strong>
            <bdi
              lang={greek ? 'grc' : word.language === 'aramaic' ? 'arc' : 'he'}
              dir={greek ? 'ltr' : 'rtl'}
            >
              {word.text}
            </bdi>
            <span>{word.transliteration}</span>
            {word.language === 'aramaic' && <small>Aramaic</small>}
          </>
        )
        return id ? (
          <button
            type="button"
            key={index}
            aria-haspopup="dialog"
            onClick={() =>
              onSelect({
                ids: [id],
                phrase: word.text,
                reference,
                translation,
                origin: 'interlinear',
                word,
              })
            }
          >
            {content}
          </button>
        ) : (
          <span key={index}>{content}</span>
        )
      })}
    </span>
  )
}
