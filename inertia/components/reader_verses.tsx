import VerseNumber from './verse_number'
import WordGuide, { useWordGuide } from './word_guide'
import { useParallel } from './parallel_reading'
import { formatNumber } from '../../shared/format_number.js'
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import {
  Asterisk,
  Pencil,
  Waypoints,
  MessageCircleQuestion,
  Languages,
  ScanText,
} from 'lucide-react'
import { markStudied } from '~/hooks/use_study'
import {
  highlightColors,
  passageLabel,
  passageSections,
  type Annotation,
  type ReaderPreferences,
  type Translation,
  type SelectedPassage,
  type StudyQuestion,
  type StudyData,
  type QuestionPassage,
} from '../../shared/reader_study.js'
import type { ReaderAtlasEntry } from '../../shared/study_atlas'
import { readerEntityMatches } from '../../shared/reader_entities.js'
import { type EntitySelection } from './reader_explainer'
import type { ReaderChapter, Selection } from './study_reader'
import { StrongVerseText, type WordSelection } from './strong_word_study'
import { chapterWordMatches } from '../../shared/chapter_search.js'
import ChapterSearchText from './chapter_search_text'

export function verseWords(chapter: ReaderChapter, number: number): WordSelection {
  const source = chapter.strongs?.[number]
  return {
    ids: [],
    phrase: 'Word study',
    reference: passageLabel(chapter.selectedBook.id, chapter.chapter, number),
    translation: chapter.translation,
    verseText: chapter.verseDetails.find((verse) => verse.number === number)?.text,
    outsideNumbering: number > (chapter.canonicalVerseCount ?? chapter.verses.length),
    source: source?.spans === null ? source : undefined,
  }
}

export function wordLinks(chapter: ReaderChapter, number: number) {
  return chapter.strongs?.[number]?.spans ?? chapter.bereanSpans?.[number]
}

export type SelectionPopup = {
  selection: Selection
  word: WordSelection
  rect: DOMRect | null
  headerBottom: number
  passage: SelectedPassage
}

export function SelectionActions({
  popup: { rect, headerBottom },
  children,
}: {
  popup: SelectionPopup
  children: ReactNode
}) {
  const toolbar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!rect) return
    const element = toolbar.current!
    const { width, height } = element.getBoundingClientRect()
    const gap = 20
    const edge = 8
    const centered = rect.left + (rect.width - width) / 2
    const above = rect.top - height - gap
    const below = rect.bottom + gap
    const top =
      above >= Math.max(headerBottom + edge, 36) ||
      (below + height + edge > window.innerHeight && rect.top > window.innerHeight - rect.bottom)
        ? above
        : below
    element.style.left = Math.max(edge, Math.min(window.innerWidth - width - edge, centered)) + 'px'
    element.style.top = Math.max(edge, Math.min(window.innerHeight - height - edge, top)) + 'px'
    element.dataset.below = String(top === below)
  }, [rect, headerBottom])
  return createPortal(
    <div
      ref={toolbar}
      className="study-selection-popup"
      data-picked={!rect || undefined}
      role="group"
      aria-label="Selected scripture actions"
      onMouseDown={(event) => event.preventDefault()}
    >
      {children}
    </div>,
    document.body
  )
}

// Tags can use any RGB color. Choose the more legible foreground by relative luminance.
function darkTag(hex: string) {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.179
}

function highlightFill(colors: string[]): CSSProperties {
  // Use translucent backgrounds so text keeps the reader theme’s contrast.
  const stops = colors.map((color) => color + '59')
  return stops.length === 1
    ? { backgroundColor: stops[0] }
    : { backgroundImage: `linear-gradient(to right, ${stops.join(', ')})` }
}

function verseMarks(
  number: number,
  notes: Annotation[],
  asked: (StudyQuestion & QuestionPassage)[],
  tags: StudyData['tags'],
  display: ReaderPreferences['annotations']
) {
  const chips: { name: string; item: Annotation | StudyQuestion; background: string }[] = []
  const style: CSSProperties = {}
  let fill: CSSProperties | undefined
  let continues = false
  if (display === 'hidden' || (!notes.length && !asked.length))
    return { style, chips, fill, continues }

  // Use notebook order so the same colors stay aligned across overlapping ranges.
  const items = [...notes, ...asked]
  const active = new Set(items.flatMap((item) => item.tags ?? []))
  if (active.size) {
    const colors: string[] = []
    const ending = items.filter((item) => item.end === number)
    for (const { name, color } of tags) {
      if (!active.has(name)) continue
      const background = display === 'subtle' ? '#d4d4d4' : color
      colors.push(background)
      const item = ending.find((entry) => entry.tags?.includes(name))
      if (item) chips.push({ name, item, background })
    }
    if (colors.length) {
      continues = items.some((item) => item.start < number && item.tags?.length)
      return { style, chips, fill: highlightFill(colors), continues }
    }
  }

  const highlight = [notes[0], ...asked]
    .filter((item) => item?.color)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
  if (highlight?.color) {
    const color = display === 'subtle' ? '#d4d4d4' : highlightColors[highlight.color]
    if ('underline' in highlight && highlight.underline) {
      style.textDecoration = `underline 3px ${color}`
      style.textUnderlineOffset = '4px'
    } else {
      fill = highlightFill([color])
      continues = highlight.start < number
    }
  }
  return { style, chips, fill, continues }
}

export function VerseText({
  parallel,
  readerRef,
  chapter,
  preferences,
  annotations,
  tags,
  questions,
  onQuestion,
  onSelect,
  section,
  picked,
  onToggleVerse,
  showGuide,
  wordStudy,
  onWordSelect,
  searchQuery = '',
  onThread,
  activeThread,
  onInterlinear,
  onAnalysis,
  studyEntries = [],
  onEntitySelect,
  selectedEntity,
}: {
  parallel?: Translation
  readerRef: RefObject<HTMLElement | null>
  chapter: ReaderChapter
  preferences: ReaderPreferences
  annotations: Annotation[]
  tags: StudyData['tags']
  questions: (StudyQuestion & QuestionPassage)[]
  onQuestion: (id: string) => void
  onSelect: (verse: number, annotation?: Annotation) => void
  section?: number[]
  picked?: number[]
  onToggleVerse: (number: number) => void
  showGuide: boolean
  wordStudy: boolean
  onWordSelect: (selection: WordSelection, verse: number) => void
  searchQuery?: string
  onThread?: (verse: number) => void
  activeThread?: { chapter: ReaderChapter; verse: number } | null
  onInterlinear?: (verse: number) => void
  onAnalysis?: (verse: number) => void
  studyEntries?: ReaderAtlasEntry[]
  onEntitySelect: (selection: EntitySelection, trigger: HTMLButtonElement) => void
  selectedEntity: EntitySelection | null
}) {
  const p = preferences
  const guide = useWordGuide(chapter, showGuide, readerRef)
  const comparison = useParallel(chapter, parallel, readerRef)
  const paired = parallel && comparison.verses
  const numbers =
    paired && !searchQuery
      ? [...new Set([...chapter.verseNumbers, ...paired.keys()])].sort((a, b) => a - b)
      : chapter.verseNumbers
  const sections =
    searchQuery || paired || showGuide || p.mode === 'verse'
      ? numbers
          .filter(
            (n) =>
              !searchQuery ||
              chapterWordMatches(
                chapter.verseDetails.find((v) => v.number === n)!.text,
                searchQuery
              ).length > 0
          )
          .map((n) => [n])
      : passageSections(chapter.verseNumbers, chapter.paragraphStarts)
  return (
    <div
      className={`bible-verses study-verses study-verses--${p.mode} study-numbers--${p.numbers}`}
      data-font={p.font}
      data-parallel={paired ? true : undefined}
      data-guide={showGuide || undefined}
      style={{
        fontSize: p.fontSize,
        lineHeight: p.lineHeight,
        letterSpacing: `${p.letterSpacing}em`,
        wordSpacing: `${p.wordSpacing}em`,
      }}
    >
      {comparison.status}
      {showGuide && (
        <div className="guide-intro">
          {guide.error ? (
            <span role="alert">
              Couldn’t load the word guide.{' '}
              <button type="button" onClick={guide.retry}>
                Retry
              </button>
            </span>
          ) : !guide.data ? (
            <span role="status">Loading words…</span>
          ) : (
            <>
              Words follow{' '}
              <a className="il" href="/licenses/helloao.txt">
                Berean
              </a>{' '}
              English order and may differ from your translation. Tap a word for its definition.
            </>
          )}
        </div>
      )}
      {sections
        .filter(
          (group) =>
            !section ||
            (paired
              ? group[0] >= section[0] && group[0] <= section.at(-1)!
              : group.some((n) => section.includes(n)))
        )
        .map((group) => (
          <div className="study-paragraph" key={group[0]}>
            {chapter.verseDetails.find((v) => v.number === group[0])?.heading && (
              <h3
                className="study-section-heading"
                aria-label={chapter.verseDetails.find((v) => v.number === group[0])!.heading}
                id={`section-${chapter.selectedBook.id}-${chapter.chapter}-${group[0]}`}
              >
                {chapter.verseDetails.find((v) => v.number === group[0])!.heading}

                {onAnalysis && (
                  <button
                    type="button"
                    className="study-analyze-passage"
                    aria-label={`Analyze passage ${chapter.selectedBook.name} ${chapter.chapter}:${group[0]}`}
                    aria-controls="study-tool-panel-analysis"
                    onClick={() => onAnalysis(group[0])}
                  >
                    <ScanText size={13} aria-hidden="true" /> Analysis
                  </button>
                )}
              </h3>
            )}
            <p>
              {group.map((number) => {
                const details = chapter.verseDetails.find((v) => v.number === number)
                const secondary = paired && (
                  <span className="parallel-text">
                    <small>
                      {parallel!.toUpperCase()} {number}
                    </small>
                    {paired.get(number) ?? <em>Verse omitted in this translation</em>}
                  </span>
                )
                if (!details)
                  return (
                    <span key={number} className="study-verse">
                      <span>
                        <em>
                          Verse {number} omitted in {chapter.translation.toUpperCase()}
                        </em>
                      </span>
                      {secondary}
                    </span>
                  )
                const matches = chapterWordMatches(details.text, searchQuery)
                const entities = readerEntityMatches(details.text, studyEntries, number)
                const reference = passageLabel(chapter.selectedBook.id, chapter.chapter, number)
                const renderText = (value: string, offset = 0) => {
                  const visible = entities.filter(
                    (match) => match.start >= offset && match.end <= offset + value.length
                  )
                  let cursor = offset
                  return (
                    <>
                      {visible.map((match) => {
                        const before = details.text.slice(cursor, match.start)
                        const beforeOffset = cursor
                        cursor = match.end
                        const phrase = details.text.slice(match.start, match.end)
                        const wordSpans =
                          wordLinks(chapter, number)?.filter(
                            (span) => span.start < match.end && span.end > match.start
                          ) ?? []
                        const studyFirst = wordStudy && wordSpans.length > 0
                        return (
                          <Fragment key={match.start}>
                            <ChapterSearchText
                              text={before}
                              matches={matches}
                              offset={beforeOffset}
                            />
                            <button
                              type="button"
                              className={
                                studyFirst ? 'study-entity-word strong-word' : 'study-entity-word'
                              }
                              aria-label={
                                studyFirst
                                  ? `Study ${phrase} and explore background`
                                  : `Explain ${phrase}`
                              }
                              aria-haspopup={studyFirst ? 'dialog' : undefined}
                              aria-controls={studyFirst ? undefined : 'study-tool-panel-explainer'}
                              aria-pressed={
                                selectedEntity?.reference === reference &&
                                selectedEntity.highlight?.start === match.start
                              }
                              onClick={(event) => {
                                if (!window.getSelection()?.isCollapsed) return
                                const trigger = event.currentTarget
                                const ids = [...new Set(wordSpans.flatMap((span) => span.ids))]
                                // Prefer the noun over the Greek definite article in a name lookup.
                                ids.sort((a, b) => Number(a === 'G3588') - Number(b === 'G3588'))
                                const word: WordSelection = {
                                  ...verseWords(chapter, number),
                                  ids,
                                  phrase,
                                  highlight: { start: match.start, end: match.end },
                                  positions:
                                    wordSpans.length &&
                                    wordSpans.every((span) => span.position !== undefined)
                                      ? wordSpans.map((span) => span.position!)
                                      : undefined,
                                }
                                const explain = () => {
                                  if (!studyFirst) void markStudied(chapter, [number])
                                  onEntitySelect({ ...word, entries: match.entries }, trigger)
                                }
                                if (studyFirst) onWordSelect({ ...word, explain }, number)
                                else explain()
                              }}
                            >
                              <ChapterSearchText
                                text={phrase}
                                matches={matches}
                                offset={match.start}
                              />
                            </button>
                          </Fragment>
                        )
                      })}
                      <ChapterSearchText
                        text={details.text.slice(cursor, offset + value.length)}
                        matches={matches}
                        offset={cursor}
                      />
                    </>
                  )
                }
                const notes = annotations.filter((a) => number >= a.start && number <= a.end)
                const asked = questions.filter((q) => number >= q.start && number <= q.end)
                notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                const annotation = notes[0]
                const { style, chips, fill, continues } = verseMarks(
                  number,
                  notes,
                  asked,
                  tags,
                  p.annotations
                )
                const highlighted =
                  chapter.verse &&
                  number >= chapter.verse &&
                  number <= (chapter.endVerse ?? chapter.verse)
                return (
                  <span
                    key={number}
                    id={
                      chapter.selectedBook.id
                        ? `verse-${number}${chapter.verse === -1 ? `-${chapter.selectedBook.id}-${chapter.chapter}` : ''}`
                        : undefined
                    }
                    data-reading-verse={number}
                    data-reading-book={chapter.selectedBook.id}
                    data-reading-chapter={chapter.chapter}
                    data-picked={picked?.includes(number) || undefined}
                    data-mark={
                      fill
                        ? continues && !searchQuery && !paired && !showGuide && !details.heading
                          ? 'continued'
                          : 'start'
                        : undefined
                    }
                    className={`study-verse${highlighted ? ' bible-verse--highlighted' : ''}`}
                  >
                    <span className="reading-primary">
                      <span className="verse-body" style={fill}>
                        <VerseNumber
                          number={number}
                          reference={reference}
                          selected={picked?.includes(number)}
                          onSelect={() => onSelect(number, annotation)}
                          onToggle={() => onToggleVerse(number)}
                        />
                        <span className="study-verse-text" style={style}>
                          {wordStudy ? (
                            <StrongVerseText
                              text={details.text}
                              links={wordLinks(chapter, number)}
                              translation={chapter.translation}
                              reference={reference}
                              onSelect={(word) => onWordSelect(word, number)}
                              renderText={renderText}
                              excludedSpans={entities}
                            />
                          ) : (
                            renderText(details.text)
                          )}
                        </span>
                        {chips.map(({ name, item, background }) => {
                          const question = 'question' in item
                          return (
                            <button
                              key={name}
                              type="button"
                              className="study-verse-tag"
                              style={{
                                backgroundColor: background,
                                color: darkTag(background) ? '#fff' : '#000',
                              }}
                              title={question ? item.question : item.note || 'Edit annotation'}
                              aria-label={`${name} · Open ${question ? 'question' : 'annotation'} on ${reference}`}
                              onClick={() =>
                                question ? onQuestion(item.id) : onSelect(number, item)
                              }
                            >
                              {name}
                            </button>
                          )
                        })}
                        {asked.length ||
                        (p.annotations !== 'hidden' && notes.length) ||
                        details.footnotes?.length
                          ? '\u00a0'
                          : ' '}
                        {wordStudy && (
                          <button
                            type="button"
                            className="study-thread-marker strong-verse-action"
                            aria-label={`Word study (${reference})`}
                            aria-haspopup="dialog"
                            title={`Study all words in ${reference}`}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => onWordSelect(verseWords(chapter, number), number)}
                          >
                            <Languages size={16} aria-hidden="true" />
                            {!wordLinks(chapter, number)?.length && ' Words'}
                          </button>
                        )}
                        {p.annotations !== 'hidden' && notes.length > 0 && (
                          <button
                            className="study-note-marker"
                            type="button"
                            aria-label={`Edit annotation on verse ${number}`}
                            onClick={() => onSelect(number, annotation)}
                            title={annotation?.note || 'Edit annotation'}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                        )}
                        {onThread && (
                          <button
                            type="button"
                            className="study-thread-marker"
                            aria-pressed={
                              activeThread?.chapter.selectedBook.id === chapter.selectedBook.id &&
                              activeThread.chapter.chapter === chapter.chapter &&
                              activeThread.verse === number
                            }
                            aria-label={`Follow threads from ${passageLabel(chapter.selectedBook.id, chapter.chapter, number)}`}
                            onClick={() => onThread(number)}
                          >
                            <Waypoints size={15} aria-hidden="true" />
                          </button>
                        )}
                        {onInterlinear && (
                          <button
                            type="button"
                            className="study-thread-marker"
                            aria-label={`Interlinear for ${reference}`}
                            title={`Interlinear for ${reference}`}
                            aria-controls="study-tool-panel-interlinear"
                            onClick={() => onInterlinear(number)}
                          >
                            <Languages size={15} aria-hidden="true" />
                          </button>
                        )}
                        {asked.length > 0 && (
                          <button
                            type="button"
                            className="study-question-marker"
                            aria-label={`View ${formatNumber(asked.length)} ${asked.length === 1 ? 'question' : 'questions'} on ${passageLabel(chapter.selectedBook.id, chapter.chapter, number)}`}
                            title={asked.map((q) => q.question).join('\n')}
                            onClick={() => onQuestion(asked[0].id)}
                          >
                            <MessageCircleQuestion size={15} aria-hidden="true" />
                            {asked.length > 1 && <span>{formatNumber(asked.length)}</span>}
                          </button>
                        )}
                        {details.footnotes?.length ? (
                          <span className="study-footnote">
                            <button
                              type="button"
                              aria-label={`Footnotes for verse ${number}`}
                              onClick={(e) => {
                                const text = e.currentTarget.nextElementSibling
                                if (text) {
                                  const open = text.hasAttribute('hidden')
                                  text.toggleAttribute('hidden', !open)
                                  e.currentTarget.setAttribute('aria-expanded', String(open))
                                }
                              }}
                              aria-expanded="false"
                            >
                              <Asterisk size={16} aria-hidden="true" />
                            </button>
                            <span hidden>{details.footnotes.join(' ')}</span>
                          </span>
                        ) : null}
                      </span>
                      {guide.data && (
                        <WordGuide
                          words={guide.data.words[number - 1]}
                          reference={reference}
                          translation={chapter.translation}
                          onSelect={(word) => onWordSelect(word, number)}
                        />
                      )}
                    </span>
                    {secondary}
                  </span>
                )
              })}
            </p>
          </div>
        ))}
      {comparison.source}
    </div>
  )
}

export function ReadingGuide({
  preferences: p,
  readerRef,
}: {
  preferences: ReaderPreferences
  readerRef: RefObject<HTMLElement | null>
}) {
  const guide = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(280)
  const [bounds, setBounds] = useState({ left: 0, right: 0, top: 0, bottom: 0 })
  useEffect(() => {
    const element = readerRef.current
    if (!element) return
    const measure = () => {
      const rect = element.getBoundingClientRect()
      const verseBlocks = element.querySelectorAll('.bible-verses')
      const firstVerse = verseBlocks[0]?.getBoundingClientRect()
      const lastVerse = verseBlocks[verseBlocks.length - 1]?.getBoundingClientRect()
      setBounds({
        left: rect.left + 18,
        right: rect.right - 18,
        top: Math.max(0, rect.top, firstVerse?.top ?? rect.top),
        bottom: Math.min(window.innerHeight, rect.bottom, lastVerse?.bottom ?? rect.bottom),
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    window.addEventListener('scroll', measure, { passive: true })
    element.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', measure)
      element.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [readerRef])
  const drag = useRef<{ id: number; offset: number } | null>(null)
  const height = p.fontSize * p.lineHeight * p.barLines
  const actualTop = Math.max(bounds.top, Math.min(bounds.bottom - height, top))
  const move = (y: number) => setTop(Math.max(bounds.top, Math.min(bounds.bottom - height, y)))
  return (
    <div
      ref={guide}
      className={`study-reading-guide study-reading-guide--${p.readingBar}`}
      style={
        {
          'top': actualTop,
          height,
          'left': bounds.left,
          'right': 'auto',
          'width': Math.max(0, bounds.right - bounds.left),
          'visibility': bounds.bottom <= bounds.top ? 'hidden' : 'visible',
          'clipPath':
            p.readingBar === 'focus'
              ? `inset(${bounds.top - actualTop}px 0 ${actualTop + height - bounds.bottom}px 0)`
              : undefined,
          '--guide-color': p.barColor,
          '--guide-opacity': p.barOpacity,
        } as CSSProperties
      }
      aria-label="Reading guide"
    >
      <button
        type="button"
        aria-label="Move reading guide; use up and down arrows"
        onPointerDown={(e) => {
          if (drag.current) return
          drag.current = { id: e.pointerId, offset: e.clientY - actualTop }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (drag.current?.id === e.pointerId) move(e.clientY - drag.current.offset)
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            move(actualTop + (e.key === 'ArrowDown' ? 1 : -1) * p.fontSize * p.lineHeight)
          }
        }}
        title="Drag the guide or use arrow keys"
      >
        ↕
      </button>
    </div>
  )
}
