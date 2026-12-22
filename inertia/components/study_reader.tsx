import { captureReadingPosition } from '~/lib/reading_position'
import { useOffline } from '~/hooks/use_offline'
import { readReaderState, writeReaderState, useReaderState } from '~/hooks/use_reader_workspace'
import { recordActivity, useLocalSearchActivity } from '~/hooks/use_activity'
import {
  Fragment,
  useEffect,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react'
import { Link } from '@adonisjs/inertia/react'
import { router } from '@inertiajs/react'
import { createPortal } from 'react-dom'
import {
  BookOpen,
  Waypoints,
  ArrowLeft,
  ArrowRight,
  NotebookPen,
  MessageCircleQuestion,
  Highlighter,
  PanelRightClose,
  PanelRightOpen,
  Languages,
  LibraryBig,
  Check,
  Search,
  ScanText,
  MapPinned,
  X,
} from 'lucide-react'
import TranslationPicker from './translation_picker'
import ReaderThreads from './reader_threads'
import ReaderResources, { ReaderInterlinear } from './reader_resources'
import type { ThreadDirection } from '../../shared/reader_threads.js'
import StudyAnnotation from './study_annotation'
import StudyQuestions from './study_questions'
import SermonEditor, { newSermon } from './sermon_editor'
import { markStudied, recordReading, updateStudy, useStudy } from '~/hooks/use_study'
import {
  highlightColors,
  passageLabel,
  passageSections,
  passageUrl,
  readerThemes,
  translationSourceUrl,
  type Annotation,
  type ReaderPreferences,
  type Translation,
  type SelectedPassage,
  type StudyQuestion,
} from '../../shared/reader_study.js'
import type { ReaderAtlasEntry } from '../../shared/study_atlas'
import { readerEntityMatches } from '../../shared/reader_entities.js'
import ReaderExplainer, { type EntitySelection } from './reader_explainer'
import ReaderAnalysis, { analysisRange } from './reader_analysis'
import '../css/study.css'
import { StrongVerseText, StrongWordModal, type WordSelection } from './strong_word_study'
import type { StrongVerse, WordSpan } from '../../shared/strongs.js'
import { chapterWordMatches } from '../../shared/chapter_search.js'
import ChapterSearchText from './chapter_search_text'

type Book = { id: string; name: string; testament: string; chapterCount: number }
export type ReaderChapter = {
  esvEnabled?: boolean
  studyEntries?: ReaderAtlasEntry[]
  threads?: ThreadDirection | null
  threadVerse?: number
  canonicalVerseCount?: number
  strongs?: Record<number, StrongVerse>
  bereanSpans?: Record<number, WordSpan[] | null>
  selectedBook: Book
  chapter: number
  verses: string[]
  verseNumbers: number[]
  verseDetails: { number: number; text: string; heading?: string; footnotes?: string[] }[]
  paragraphStarts: number[]
  translation: Translation
  translationName: string
  copyright: string
  previous: { label: string; href: string } | null
  next: { label: string; href: string } | null
  verse?: number
  endVerse?: number
}
const studyTabs = [
  { id: 'analysis', label: 'Analysis', icon: ScanText },
  { id: 'explainer', label: 'Explainer', icon: BookOpen },
  { id: 'threads', label: 'Threads', icon: Waypoints },
  { id: 'interlinear', label: 'Interlinear', icon: Languages },
  { id: 'resources', label: 'Online resources', icon: LibraryBig },
  { id: 'sermons', label: 'Sermon notes', icon: NotebookPen },
  { id: 'qa', label: 'Q&A', icon: MessageCircleQuestion },
  { id: 'annotations', label: 'Annotations', icon: Highlighter },
] as const
type StudyTab = (typeof studyTabs)[number]['id']

type Selection = {
  chapter: ReaderChapter
  verse: number
  endVerse: number
  quote?: string
  annotation?: Annotation
  focusOnOpen?: boolean
}
function verseWords(chapter: ReaderChapter, number: number): WordSelection {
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

function wordLinks(chapter: ReaderChapter, number: number) {
  return chapter.strongs?.[number]?.spans ?? chapter.bereanSpans?.[number]
}

type SelectionPopup = {
  selection: Selection
  word: WordSelection
  rect: DOMRect
  headerBottom: number
  passage: SelectedPassage
}

function SelectionActions({
  popup: { rect, headerBottom },
  children,
}: {
  popup: SelectionPopup
  children: ReactNode
}) {
  const toolbar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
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
      role="group"
      aria-label="Selected scripture actions"
      onMouseDown={(event) => event.preventDefault()}
    >
      {children}
    </div>,
    document.body
  )
}

function VerseText({
  chapter,
  preferences,
  annotations,
  questions,
  onQuestion,
  onSelect,
  section,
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
  chapter: ReaderChapter
  preferences: ReaderPreferences
  annotations: Annotation[]
  questions: StudyQuestion[]
  onQuestion: (id: string) => void
  onSelect: (verse: number, annotation?: Annotation) => void
  section?: number[]
  wordStudy: boolean
  onWordSelect: (selection: WordSelection, verse: number) => void
  searchQuery?: string
  onThread?: (verse: number) => void
  activeThread?: { chapter: ReaderChapter; verse: number } | null
  onInterlinear?: (verse: number) => void
  onAnalysis: (verse: number) => void
  studyEntries?: ReaderAtlasEntry[]
  onEntitySelect: (selection: EntitySelection, trigger: HTMLButtonElement) => void
  selectedEntity: EntitySelection | null
}) {
  const p = preferences
  const sections =
    searchQuery || p.mode === 'verse'
      ? chapter.verseNumbers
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
      style={{
        fontSize: p.fontSize,
        lineHeight: p.lineHeight,
        letterSpacing: `${p.letterSpacing}em`,
        wordSpacing: `${p.wordSpacing}em`,
      }}
    >
      {sections
        .filter((group) => !section || group.some((n) => section.includes(n)))
        .map((group) => (
          <div className="study-paragraph" key={group[0]}>
            {chapter.verseDetails.find((v) => v.number === group[0])?.heading && (
              <h3
                className="study-section-heading"
                aria-label={chapter.verseDetails.find((v) => v.number === group[0])!.heading}
                id={`section-${chapter.selectedBook.id}-${chapter.chapter}-${group[0]}`}
              >
                {chapter.verseDetails.find((v) => v.number === group[0])!.heading}

                <button
                  type="button"
                  className="study-analyze-passage"
                  aria-label={`Analyze passage ${chapter.selectedBook.name} ${chapter.chapter}:${group[0]}`}
                  aria-controls="study-tool-panel-analysis"
                  onClick={() => onAnalysis(group[0])}
                >
                  <ScanText size={13} aria-hidden="true" /> Analysis
                </button>
              </h3>
            )}
            <p>
              {group.map((number) => {
                const details = chapter.verseDetails.find((v) => v.number === number)!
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
                        const wordSpans = wordStudy
                          ? wordLinks(chapter, number)?.filter(
                              (span) => span.start < match.end && span.end > match.start
                            )
                          : undefined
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
                                wordSpans?.length
                                  ? 'study-entity-word strong-word'
                                  : 'study-entity-word'
                              }
                              aria-label={
                                wordSpans?.length
                                  ? `Study ${phrase} and explore background`
                                  : `Explain ${phrase}`
                              }
                              aria-haspopup={wordSpans?.length ? 'dialog' : undefined}
                              aria-controls={
                                wordSpans?.length ? undefined : 'study-tool-panel-explainer'
                              }
                              aria-pressed={
                                selectedEntity?.reference === reference &&
                                selectedEntity?.phrase === phrase
                              }
                              onClick={(event) => {
                                if (!window.getSelection()?.isCollapsed) return
                                const trigger = event.currentTarget
                                const explain = () => {
                                  if (!wordSpans?.length) void markStudied(chapter, [number])
                                  onEntitySelect(
                                    { phrase, reference, entries: match.entries },
                                    trigger
                                  )
                                }
                                if (!wordSpans?.length) return explain()
                                const ids = [...new Set(wordSpans.flatMap((span) => span.ids))]
                                // Prefer the noun over the Greek definite article in a name lookup.
                                ids.sort((a, b) => Number(a === 'G3588') - Number(b === 'G3588'))
                                onWordSelect(
                                  {
                                    ids,
                                    phrase,
                                    reference,
                                    translation: chapter.translation,
                                    verseText: details.text,
                                    highlight: match,
                                    explain,
                                    positions: wordSpans.every(
                                      (span) => span.position !== undefined
                                    )
                                      ? wordSpans.map((span) => span.position!)
                                      : undefined,
                                  },
                                  number
                                )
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
                const annotation = [...notes].sort((a, b) =>
                  b.updatedAt.localeCompare(a.updatedAt)
                )[0]
                const colored = p.annotations !== 'hidden' && annotation?.color
                const color = colored
                  ? p.annotations === 'subtle'
                    ? '#d4d4d4'
                    : highlightColors[annotation.color as keyof typeof highlightColors]
                  : undefined
                const highlighted =
                  chapter.verse &&
                  number >= chapter.verse &&
                  number <= (chapter.endVerse ?? chapter.verse)
                const style: CSSProperties = colored
                  ? annotation.underline
                    ? { textDecoration: `underline 3px ${color}`, textUnderlineOffset: '4px' }
                    : { backgroundColor: color, color: '#171717', boxDecorationBreak: 'clone' }
                  : {}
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
                    className={`study-verse${highlighted ? ' bible-verse--highlighted' : ''}`}
                  >
                    <sup>
                      <button
                        type="button"
                        aria-label={`Annotate ${passageLabel(chapter.selectedBook.id, chapter.chapter, number)}`}
                        onClick={() => onSelect(number, annotation)}
                      >
                        {number}
                      </button>
                    </sup>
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
                    </span>{' '}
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
                        ✎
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
                        aria-label={`View ${asked.length} ${asked.length === 1 ? 'question' : 'questions'} on ${passageLabel(chapter.selectedBook.id, chapter.chapter, number)}`}
                        title={asked.map((q) => q.question).join('\n')}
                        onClick={() => onQuestion(asked[0].id)}
                      >
                        <MessageCircleQuestion size={15} aria-hidden="true" />
                        {asked.length > 1 && <span>{asked.length}</span>}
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
                          *
                        </button>
                        <span hidden>{details.footnotes.join(' ')}</span>
                      </span>
                    ) : null}
                  </span>
                )
              })}
            </p>
          </div>
        ))}
    </div>
  )
}

function ReadingGuide({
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

export default function StudyReader({
  chapter: c,
  onChapterContextMenu,
  studyEntries,
  readerRef,
  headingRef,
}: {
  chapter: ReaderChapter
  onChapterContextMenu: (event: React.MouseEvent, book: string, chapter: number) => void
  studyEntries: ReaderAtlasEntry[]
  readerRef: RefObject<HTMLElement | null>
  headingRef: RefObject<HTMLHeadingElement | null>
}) {
  const { data, ready, saving, error } = useStudy()
  const offline = useOffline()
  const p = data.preferences
  const [paneOpen, setNotesOpen] = useReaderState('pane-open', !!c.threads)
  const [temporaryTab, setTemporaryTab] = useState<StudyTab | null>(null)
  const visibleTabs = studyTabs.filter(
    (tab) =>
      (!offline || ['analysis', 'threads', 'sermons', 'qa', 'annotations'].includes(tab.id)) &&
      (!p.hiddenTabs?.includes(tab.id) || tab.id === temporaryTab)
  )
  const notesOpen = paneOpen && visibleTabs.length > 0
  const [entitySelection, setEntitySelection] = useState<EntitySelection | null>(null)
  const explainerTrigger = useRef<HTMLButtonElement | null>(null)
  const openEntity = (selected: EntitySelection, trigger: HTMLButtonElement) => {
    explainerTrigger.current = trigger
    setEntitySelection(selected)
    setActiveTab('explainer')
    setNotesOpen(true)
    setMobileView('notes')
    requestAnimationFrame(() => {
      const panel = document.getElementById('study-tool-panel-explainer')
      panel?.focus({ preventScroll: true })
      const content = document.getElementById('study-pane-content')
      if (content) content.scrollTop = 0
    })
    void recordActivity({ event: 'wordLookups' })
  }
  const [showWords, setWordStudy] = useReaderState('word-study', false)
  const wordStudy = !offline && showWords
  const [wordSelection, setWordSelection] = useState<WordSelection | null>(null)
  const [savedTab, saveTab] = useReaderState<StudyTab>(
    'active-tab',
    c.threads ? 'threads' : 'analysis'
  )
  const activeTab =
    visibleTabs.find((tab) => tab.id === temporaryTab)?.id ??
    visibleTabs.find((tab) => tab.id === savedTab)?.id ??
    visibleTabs[0]?.id
  const setActiveTab = (tab: StudyTab) => {
    const hidden = p.hiddenTabs?.includes(tab)
    setTemporaryTab(hidden ? tab : null)
    if (!hidden) saveTab(tab)
  }
  const [analysisTarget, setAnalysisTarget] = useState<{
    chapter: ReaderChapter
    start: number
    end: number
  } | null>(null)
  const openAnalysis = (chapter: ReaderChapter, verse: number, endVerse?: number) => {
    const range =
      endVerse === undefined ? analysisRange(chapter, verse) : { start: verse, end: endVerse }
    void markStudied(
      chapter,
      chapter.verseNumbers.filter((n) => n >= range.start && n <= range.end)
    )
    setAnalysisTarget({ chapter, ...range })
    setActiveTab('analysis')
    setNotesOpen(true)
    setMobileView('notes')
    requestAnimationFrame(() => {
      document.getElementById('study-tool-panel-analysis')?.focus({ preventScroll: true })
      const content = document.getElementById('study-pane-content')
      if (content) content.scrollTop = 0
    })
  }
  const [mobileView, changeMobileView] = useState('bible')
  const returnToVerse = useRef<ReturnType<typeof captureReadingPosition>>(undefined)
  function setMobileView(next: string) {
    if (mobileView !== next && window.matchMedia('(max-width: 1200px)').matches) {
      if (next === 'notes') returnToVerse.current = captureReadingPosition(readerRef.current)
      else {
        const restore = returnToVerse.current
        if (restore) requestAnimationFrame(restore)
        returnToVerse.current = undefined
      }
    }
    changeMobileView(next)
  }
  const [interlinearTarget, setInterlinearTarget] = useState({
    chapter: c,
    verse: String(c.verse ?? c.verseNumbers[0] ?? 1),
  })
  const openInterlinear = (chapter: ReaderChapter, verse: number, numbers = [verse]) => {
    void markStudied(chapter, numbers)
    setInterlinearTarget({ chapter, verse: String(verse) })
    setActiveTab('interlinear')
    setNotesOpen(true)
    setMobileView('notes')
  }
  const [threadDirection, setThreadDirection] = useState<ThreadDirection>(c.threads ?? 'outgoing')
  const [threadTarget, setThreadTarget] = useState({
    chapter: c,
    verse: c.threadVerse ?? c.verse ?? 1,
  })
  const rememberThread = (chapter: ReaderChapter, verse: number, direction = threadDirection) => {
    void markStudied(chapter, [verse])
    if (
      chapter.selectedBook.id !== c.selectedBook.id ||
      chapter.chapter !== c.chapter ||
      verse > (chapter.canonicalVerseCount ?? Infinity)
    )
      return
    const url = new URL(window.location.href)
    url.searchParams.set('threads', direction)
    url.searchParams.set('threadVerse', String(verse))
    router.replace({
      url: url.pathname + url.search,
      props: (props) => ({ ...props, threads: direction, threadVerse: verse }),
      preserveState: true,
      preserveScroll: true,
    })
  }
  const openThreads = (chapter = c, verse = chapter.verse ?? 1) => {
    rememberThread(chapter, verse)
    setThreadTarget({ chapter, verse })
    setActiveTab('threads')
    setNotesOpen(true)
    setMobileView('notes')
  }
  function selectTool(tab: StudyTab) {
    if (tab === 'threads') rememberThread(threadTarget.chapter, threadTarget.verse)
    if (tab === 'interlinear')
      void markStudied(interlinearTarget.chapter, [Number(interlinearTarget.verse)])
    setActiveTab(tab)
    setNotesOpen(true)
    setMobileView('notes')
  }
  const [sermonId, setSermonId] = useState('')
  const [sermonPassage, setSermonPassage] = useState<SelectedPassage | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [annotationDraft, setAnnotationDraft] = useState(0)
  const [popup, setPopup] = useState<SelectionPopup | null>(null)
  const [questionDraft, setQuestionDraft] = useState<SelectedPassage | null>(null)
  const [questionId, setQuestionId] = useState('')
  const [questionChapter, setQuestionChapter] = useState({
    book: c.selectedBook.id,
    chapter: c.chapter,
  })
  const [sectionIndex, setSectionIndex] = useState(0)
  const [extra, setExtra] = useState<ReaderChapter[]>([])
  const [loading, setLoading] = useState(false)
  const loadingRequest = useRef(false)
  const [loadError, setLoadError] = useState('')
  const [bookSearch, setBookSearch] = useState('')
  const [chapterSearch, setChapterSearch] = useState('')
  const searchQuery = chapterSearch.trim()
  const searchInput = useRef<HTMLInputElement>(null)
  const searchResults = useMemo(() => {
    const counts = c.verseDetails.map((v) => chapterWordMatches(v.text, searchQuery).length)
    return {
      matches: counts.reduce((sum, count) => sum + count, 0),
      verses: counts.filter(Boolean).length,
    }
  }, [c.verseDetails, searchQuery])
  useLocalSearchActivity(searchQuery, searchResults.matches, 'chapter', ready)
  const visitedChapters = useRef(new Set([`${c.selectedBook.id}:${c.chapter}`]))
  const progressRef = useRef(data.history)
  const preferencesRef = useRef(p)
  const endRef = useRef<HTMLDivElement>(null)
  const stickyHeader = useRef<HTMLDivElement>(null)
  const loadRef = useRef<HTMLDivElement>(null)
  const initialized = useRef(false)
  const latestVerse = useRef(c.verse ?? 1)
  const focus = useRef({
    book: c.selectedBook.id,
    chapter: c.chapter,
    verse: c.verse,
    end: c.endVerse,
  })
  const changeTranslation = (code: Translation | 'esv') => {
    const { book, chapter, verse, end } = focus.current
    const target = new URL(passageUrl(book, chapter, code, verse, end), window.location.origin)
    if (
      code !== 'esv' &&
      activeTab === 'threads' &&
      threadTarget.chapter.selectedBook.id === book &&
      threadTarget.chapter.chapter === chapter
    ) {
      target.searchParams.set('threads', threadDirection)
      target.searchParams.set('threadVerse', String(threadTarget.verse))
    }
    router.visit(target.pathname + target.search + target.hash)
  }
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    progressRef.current = data.history
    preferencesRef.current = p
  }, [data.history, p])
  const sections = useMemo(
    () =>
      passageSections(
        c.verseNumbers,
        c.verseDetails.filter((verse) => verse.heading).map((verse) => verse.number)
      ),
    [c.verseNumbers, c.verseDetails]
  )
  const currentSection = sections[Math.min(sectionIndex, sections.length - 1)]
  const analysis = analysisTarget ?? {
    chapter: c,
    ...(c.verse && c.endVerse
      ? { start: c.verse, end: c.endVerse }
      : analysisRange(c, c.verse ?? currentSection[0])),
  }
  const history = data.history.find(
    (h) =>
      h.book === c.selectedBook.id && h.chapter === c.chapter && h.translation === c.translation
  )
  const popupHistory =
    popup &&
    data.history.find(
      (h) =>
        h.book === popup.passage.book &&
        h.chapter === popup.passage.chapter &&
        h.translation === popup.passage.translation
    )
  const selectionRead = popup?.passage.numbers.every((n) => popupHistory?.completed.includes(n))
  const chapterRead = c.verseNumbers.every((number) => history?.completed.includes(number))
  const annotations = data.annotations.filter(
    (a) => a.set === data.activeSet && a.translation === c.translation
  )
  const chapterAnnotations = (chapter: ReaderChapter) =>
    annotations.filter((a) => a.book === chapter.selectedBook.id && a.chapter === chapter.chapter)
  const chapterQuestions = (chapter: ReaderChapter) =>
    data.questions.filter(
      (q) =>
        q.book === chapter.selectedBook.id &&
        q.chapter === chapter.chapter &&
        q.translation === chapter.translation
    )
  const theme = readerThemes.find((t) => t.id === p.theme)
  const background = p.theme === 'custom' ? p.background : theme?.background
  const text = p.theme === 'custom' ? p.text : theme?.text
  const style = {
    ...(background ? { background, '--reader-background': background } : {}),
    ...(text ? { 'color': text, '--reader-ink': text } : {}),
  } as CSSProperties
  const selectedSermon = data.sermons.find((s) => s.id === sermonId) ?? data.sermons[0]

  useEffect(() => {
    const header = stickyHeader.current
    const reader = readerRef.current
    if (!header || !reader) return
    const measure = () => {
      const height = `${header.getBoundingClientRect().height}px`
      reader.style.setProperty('--study-header-height', height)
      reader
        .closest<HTMLElement>('.bible-reader')
        ?.style.setProperty('--study-pane-header-height', height)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(header)
    return () => observer.disconnect()
  }, [readerRef])

  const positionKey = `position:${c.selectedBook.id}:${c.chapter}:${c.translation}`
  const restoredPosition = useRef(false)
  useEffect(() => {
    const reader = readerRef.current
    if (!reader) return
    const save = () => {
      if (!restoredPosition.current || searchQuery || reader.getClientRects().length === 0) return
      const mobile = window.matchMedia('(max-width: 720px)').matches
      const top = Math.max(0, stickyHeader.current?.getBoundingClientRect().bottom ?? 0)
      const verse = [...reader.querySelectorAll<HTMLElement>('[data-reading-verse]')].find(
        (node) => node.getBoundingClientRect().bottom > top + 20
      )
      if (!verse) return
      const position = {
        verse: Number(verse.dataset.readingVerse),
        book: verse.dataset.readingBook,
        chapter: Number(verse.dataset.readingChapter),
        offset: verse.getBoundingClientRect().top - top,
        mobile,
        windowY: window.scrollY,
      }
      writeReaderState(positionKey, position)
      writeReaderState(`position:${position.book}:${position.chapter}:${c.translation}`, position)
      writeReaderState(
        'last-passage',
        passageUrl(verse.dataset.readingBook!, Number(verse.dataset.readingChapter), c.translation)
      )
    }
    reader.addEventListener('scroll', save, { passive: true })
    window.addEventListener('scroll', save, { passive: true })
    const stop = router.on('before', save)
    return () => {
      stop()
      reader.removeEventListener('scroll', save)
      window.removeEventListener('scroll', save)
    }
  }, [positionKey, c.translation, readerRef, searchQuery])

  useEffect(() => {
    if (!ready || initialized.current) return
    initialized.current = true
    const saved = progressRef.current.find(
      (h) =>
        h.book === c.selectedBook.id && h.chapter === c.chapter && h.translation === c.translation
    )
    const position = readReaderState<{
      verse: number
      book: string
      chapter: number
      offset: number
      mobile: boolean
      windowY: number
    } | null>(positionKey, null)
    const canRestore =
      !c.verse && position?.book === c.selectedBook.id && position.chapter === c.chapter
    const verse = c.verse ?? (canRestore ? position.verse : saved?.verse) ?? 1
    writeReaderState('last-passage', passageUrl(c.selectedBook.id, c.chapter, c.translation))
    latestVerse.current = verse
    if (!c.verse && verse > 1) focus.current.verse = verse
    if (preferencesRef.current.mode === 'passage')
      setSectionIndex(
        Math.max(
          0,
          sections.findIndex((section) => section.includes(verse))
        )
      )
    void recordActivity({
      event: 'chapterVisits',
      unique: { kind: 'chapters', id: `${c.selectedBook.id}:${c.chapter}` },
    })
    const thread = c.threads && c.threadVerse
    void recordReading(
      {
        book: c.selectedBook.id,
        chapter: c.chapter,
        translation: c.translation,
        verse,
        ...(c.endVerse && c.endVerse > verse ? { endVerse: c.endVerse } : {}),
      },
      {
        completed: thread && c.verseNumbers.includes(thread) ? [thread] : undefined,
        chapterNumbers: c.verseNumbers,
      }
    )
    const timer = window.setTimeout(() => {
      const node = readerRef.current?.querySelector(`#verse-${verse}`)
      if (canRestore && node) {
        if (!window.matchMedia('(max-width: 720px)').matches && !position.mobile)
          window.scrollTo(0, position.windowY ?? 0)
        const top = Math.max(0, stickyHeader.current?.getBoundingClientRect().bottom ?? 0)
        const delta = node.getBoundingClientRect().top - top - position.offset
        if (window.matchMedia('(max-width: 720px)').matches) window.scrollBy(0, delta)
        else readerRef.current?.scrollBy(0, delta)
      } else if (verse > 1) node?.scrollIntoView({ block: 'center' })
      restoredPosition.current = true
    }, 100)
    return () => window.clearTimeout(timer)
  }, [ready, c, readerRef, sections, positionKey])

  useEffect(() => {
    if (!ready) return
    const reader = readerRef.current
    let timer: ReturnType<typeof setTimeout>
    const savePosition = () => {
      if (searchQuery || !reader?.getClientRects().length) return
      const top = window.matchMedia('(max-width: 720px)').matches
        ? 0
        : (reader?.getBoundingClientRect().top ?? 0)
      const nodes = [...(reader?.querySelectorAll<HTMLElement>('[data-reading-verse]') ?? [])]
      const visible = nodes.find(
        (node) =>
          node.getBoundingClientRect().bottom >
          Math.max(0, top, stickyHeader.current?.getBoundingClientRect().bottom ?? 0) + 20
      )
      if (!visible) return
      const verse = Number(visible.dataset.readingVerse)
      const current = focus.current
      const selected = current.verse && reader?.querySelector('#verse-' + current.verse)
      if (
        selected &&
        current.end &&
        selected.getBoundingClientRect().bottom >
          Math.max(top, stickyHeader.current?.getBoundingClientRect().bottom ?? 0) &&
        selected.getBoundingClientRect().top <
          Math.min(window.innerHeight, reader?.getBoundingClientRect().bottom ?? 0)
      )
        return
      focus.current = {
        book: visible.dataset.readingBook!,
        chapter: Number(visible.dataset.readingChapter),
        verse,
        end: undefined,
      }
      if (
        verse === latestVerse.current &&
        current.end === undefined &&
        visible.dataset.readingBook === current.book &&
        Number(visible.dataset.readingChapter) === current.chapter
      )
        return
      latestVerse.current = verse
      const chapterKey = `${visible.dataset.readingBook}:${visible.dataset.readingChapter}`
      if (!visitedChapters.current.has(chapterKey)) {
        visitedChapters.current.add(chapterKey)
        void recordActivity({
          event: 'chapterVisits',
          unique: { kind: 'chapters', id: chapterKey },
        })
      }
      void recordReading({
        book: visible.dataset.readingBook!,
        chapter: Number(visible.dataset.readingChapter),
        translation: c.translation,
        verse,
      })
    }
    const onScroll = () => {
      clearTimeout(timer)
      timer = setTimeout(savePosition, 400)
    }
    reader?.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      clearTimeout(timer)
      reader?.removeEventListener('scroll', onScroll)
      window.removeEventListener('scroll', onScroll)
    }
  }, [ready, c, readerRef, searchQuery])

  useEffect(() => {
    if (!ready || searchQuery || !p.autoMark || p.mode === 'passage' || !endRef.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          void recordReading(
            {
              book: c.selectedBook.id,
              chapter: c.chapter,
              translation: c.translation,
              verse: latestVerse.current,
            },
            { completed: c.verseNumbers }
          )
          observer.disconnect()
        }
      },
      {
        root: window.matchMedia('(max-width: 720px)').matches ? null : readerRef.current,
        threshold: 1,
      }
    )
    observer.observe(endRef.current)
    return () => observer.disconnect()
  }, [ready, p.autoMark, p.mode, c, readerRef, searchQuery])

  const next = extra.at(-1)?.next ?? (extra.length ? null : c.next)
  async function loadNext() {
    if (!next || loadingRequest.current) return
    loadingRequest.current = true
    setLoading(true)
    setLoadError('')
    try {
      const url = new URL(next.href, window.location.origin)
      const response = await fetch(`/bible/chapter${url.search}`, {
        headers: { Accept: 'application/json' },
      })
      if (!response.ok)
        throw new Error('Unable to load the next chapter. Check your connection and retry.')
      const result = (await response.json()) as ReaderChapter
      setExtra((items) => [...items, result])
      void recordActivity({ event: 'continuousChaptersLoaded' })
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load chapter.')
    } finally {
      loadingRequest.current = false
      setLoading(false)
    }
  }
  useEffect(() => {
    if (!p.continuous || p.mode === 'passage' || !next || loading || loadError || !loadRef.current)
      return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadNext()
      },
      {
        root: window.matchMedia('(max-width: 720px)').matches ? null : readerRef.current,
        rootMargin: '100px',
      }
    )
    observer.observe(loadRef.current)
    return () => observer.disconnect()
  })

  useEffect(() => {
    if (!ready) return
    const populateAnnotation = () => {
      const selected = window.getSelection()
      const reader = readerRef.current
      if (!reader || !selected || selected.isCollapsed || !selected.rangeCount) {
        // Keep the popup reachable while tabbing from selected scripture into its actions.
        if (!document.activeElement?.closest('.study-selection-popup')) setPopup(null)
        return
      }
      const range = selected.getRangeAt(0)
      if (!reader.contains(range.startContainer) || !reader.contains(range.endContainer)) {
        setPopup(null)
        return
      }

      // Intersect only Scripture text, excluding verse numbers, headings and note controls.
      const passages = Array.from(
        reader.querySelectorAll<HTMLElement>('.study-verse-text')
      ).flatMap((element) => {
        if (!range.intersectsNode(element)) return []
        const part = document.createRange()
        part.selectNodeContents(element)
        if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0)
          part.setStart(range.startContainer, range.startOffset)
        if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0)
          part.setEnd(range.endContainer, range.endOffset)
        const raw = part.toString()
        const quote = raw.trim()
        const prefix = document.createRange()
        prefix.selectNodeContents(element)
        prefix.setEnd(part.startContainer, part.startOffset)
        const startOffset = prefix.toString().length + raw.length - raw.trimStart().length
        const verse = element.closest<HTMLElement>('[data-reading-verse]')!
        return quote ? [{ verse, quote, startOffset, endOffset: startOffset + quote.length }] : []
      })
      if (!passages.length) {
        setPopup(null)
        return
      }
      const first = passages[0].verse.dataset
      // Stored annotations belong to one chapter; never silently truncate a cross-chapter range.
      if (
        passages.some(
          ({ verse }) =>
            verse.dataset.readingBook !== first.readingBook ||
            verse.dataset.readingChapter !== first.readingChapter
        )
      ) {
        setPopup(null)
        return
      }
      const chapter = [c, ...extra].find(
        (item) =>
          item.selectedBook.id === first.readingBook &&
          item.chapter === Number(first.readingChapter)
      )
      if (!chapter) return
      const nextSelection: Selection = {
        chapter,
        verse: Number(first.readingVerse),
        endVerse: Number(passages[passages.length - 1].verse.dataset.readingVerse),
        quote: passages.map((part) => part.quote).join(' '),
        focusOnOpen: false,
      }
      if (notesOpen && activeTab === 'annotations') {
        setSelection((current) => ({ ...current, ...nextSelection }))
      }
      const rect = range.getBoundingClientRect()
      const readerBounds = reader.getBoundingClientRect()
      if (
        rect.bottom < Math.max(0, readerBounds.top) ||
        rect.top > Math.min(window.innerHeight, readerBounds.bottom)
      ) {
        setPopup(null)
        return
      }
      const numbers = passages.map((part) => Number(part.verse.dataset.readingVerse))
      const choices = passages.map((part, index) => {
        const number = numbers[index]
        const spans =
          wordLinks(chapter, number)?.filter(
            (span) => span.start < part.endOffset && span.end > part.startOffset
          ) ?? []
        const positions = spans.flatMap((span) =>
          span.position === undefined ? [] : [span.position]
        )
        return {
          ...verseWords(chapter, number),
          phrase: part.quote,
          highlight: { start: part.startOffset, end: part.endOffset },
          ids: [...new Set(spans.flatMap((span) => span.ids))],
          positions: positions.length ? positions : undefined,
        }
      })
      let word: WordSelection = { ...choices[0] }
      if (choices.length > 1) {
        const ids = [...new Set(choices.flatMap((choice) => choice.ids))]
        word.choices = choices
        // Retain a combined dictionary lookup for tagged ranges as well as
        // each verse's exact selection and original-language positions.
        if (ids.length) {
          const combined = {
            ids,
            reference: passageLabel(
              chapter.selectedBook.id,
              chapter.chapter,
              nextSelection.verse,
              nextSelection.endVerse
            ),
            phrase: nextSelection.quote!,
            translation: chapter.translation,
          }
          word = { ...combined, choices: [combined, ...choices] }
        }
      }
      setPopup({
        selection: nextSelection,
        word,
        rect,
        headerBottom: stickyHeader.current?.getBoundingClientRect().bottom ?? 0,
        passage: {
          book: chapter.selectedBook.id,
          chapter: chapter.chapter,
          translation: chapter.translation,
          start: nextSelection.verse,
          end: nextSelection.endVerse,
          quote: nextSelection.quote!,
          numbers,
        },
      })
    }
    const dismiss = () => setPopup(null)
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss()
    }
    const outside = (event: PointerEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest('.study-selection-popup, .strong-toggle, .strong-verse-action')
      )
        dismiss()
    }
    document.addEventListener('selectionchange', populateAnnotation)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', populateAnnotation, true)
    window.addEventListener('resize', dismiss)
    return () => {
      document.removeEventListener('selectionchange', populateAnnotation)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', populateAnnotation, true)
      window.removeEventListener('resize', dismiss)
    }
  }, [activeTab, notesOpen, ready, readerRef, c, extra])

  function closeSelection() {
    setPopup(null)
    window.getSelection()?.removeAllRanges()
  }

  function studyWords(chapter: ReaderChapter, word: WordSelection, verse: number) {
    if (
      popup &&
      popup.selection.chapter.selectedBook.id === chapter.selectedBook.id &&
      popup.selection.chapter.chapter === chapter.chapter &&
      popup.passage.numbers.includes(verse)
    ) {
      void markStudied(chapter, popup.passage.numbers)
      setWordSelection(popup.word)
      closeSelection()
    } else {
      void markStudied(chapter, [verse])
      setWordSelection(word)
    }
  }

  function openQuestion(id: string, chapter = c) {
    const question = data.questions.find((q) => q.id === id)
    setQuestionChapter({
      book: question?.book ?? chapter.selectedBook.id,
      chapter: question?.chapter ?? chapter.chapter,
    })
    setQuestionId(id)
    setActiveTab('qa')
    setNotesOpen(true)
    setMobileView('notes')
  }

  function selectVerse(chapter: ReaderChapter, verse: number, annotation?: Annotation) {
    setAnnotationDraft((current) => current + 1)
    setSelection({
      chapter,
      verse: annotation?.start ?? verse,
      endVerse: annotation?.end ?? verse,
      quote: annotation?.quote,
      annotation,
      focusOnOpen: true,
    })
    setActiveTab('annotations')
    setNotesOpen(true)
    setMobileView('notes')
  }
  const markSection = () =>
    void recordReading(
      {
        book: c.selectedBook.id,
        chapter: c.chapter,
        translation: c.translation,
        verse: currentSection[0],
      },
      {
        completed: currentSection,
        unmark: currentSection.every((n) => history?.completed.includes(n)),
      }
    )
  const jumpSection = (index: number) => {
    setSectionIndex(index)
    setAnalysisTarget({ chapter: c, start: sections[index][0], end: sections[index].at(-1)! })
    const verse = sections[index][0]
    latestVerse.current = verse
    void recordReading({
      book: c.selectedBook.id,
      chapter: c.chapter,
      translation: c.translation,
      verse,
      ...(c.endVerse && c.endVerse > verse ? { endVerse: c.endVerse } : {}),
    })
    if (p.mode !== 'passage')
      (
        readerRef.current?.querySelector(`#section-${c.selectedBook.id}-${c.chapter}-${verse}`) ??
        readerRef.current?.querySelector(`#verse-${verse}`)
      )?.scrollIntoView({ block: 'start' })
  }
  const addSermon = async () => {
    const sermon = newSermon()
    if (await updateStudy((d) => ({ ...d, sermons: [sermon, ...d.sermons] }))) {
      setSermonId(sermon.id)
      setNotesOpen(true)
      setMobileView('notes')
    }
  }
  return (
    <div
      className={`study-reader-shell ${visibleTabs.length === 0 ? 'study-reader-shell--no-tools' : notesOpen ? 'study-reader-shell--split' : 'study-reader-shell--collapsed'}`}
      data-mobile-view={mobileView}
      onTouchStart={(event) => {
        if (
          !notesOpen ||
          event.touches.length !== 1 ||
          !window.matchMedia('(max-width: 720px)').matches ||
          (event.target instanceof HTMLElement &&
            event.target.closest('input, textarea, select, button, a, [contenteditable]'))
        )
          return
        swipeStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }
      }}
      onTouchEnd={(event) => {
        const start = swipeStart.current
        swipeStart.current = null
        if (!start || !event.changedTouches[0] || window.getSelection()?.isCollapsed === false)
          return
        const dx = event.changedTouches[0].clientX - start.x
        const dy = event.changedTouches[0].clientY - start.y
        if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 2)
          setMobileView(dx < 0 ? 'notes' : 'bible')
      }}
      onTouchCancel={() => {
        swipeStart.current = null
      }}
    >
      {popup && (
        <SelectionActions popup={popup}>
          <button
            type="button"
            aria-label="Analyze selected scripture"
            data-tooltip="Analysis"
            onClick={() => {
              openAnalysis(popup.selection.chapter, popup.selection.verse, popup.selection.endVerse)
              closeSelection()
            }}
          >
            <ScanText size={19} aria-hidden="true" />
          </button>
          {!offline && (
            <button
              type="button"
              aria-label="Map selected scripture"
              data-tooltip="3D atlas"
              onClick={async () => {
                await markStudied(popup.selection.chapter, popup.passage.numbers)
                const { chapter, verse, endVerse } = popup.selection
                const ref = passageLabel(chapter.selectedBook.id, chapter.chapter, verse, endVerse)
                window.location.assign(
                  `/atlas-3d/?ref=${encodeURIComponent(ref)}&translation=${chapter.translation}`
                )
              }}
            >
              <MapPinned size={19} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-label="Annotate selected scripture"
            data-tooltip="Annotate"
            onClick={() => {
              setSelection({ ...popup.selection, focusOnOpen: true })
              setAnnotationDraft((current) => current + 1)
              setActiveTab('annotations')
              setNotesOpen(true)
              setMobileView('notes')
              closeSelection()
            }}
          >
            <Highlighter size={19} aria-hidden="true" />
          </button>
          {!offline && (
            <button
              type="button"
              aria-label="Strong’s for selected scripture"
              data-tooltip="Word study"
              aria-haspopup="dialog"
              onClick={() => {
                studyWords(popup.selection.chapter, popup.word, popup.selection.verse)
              }}
            >
              <Languages size={19} aria-hidden="true" />
            </button>
          )}
          {!offline && (
            <button
              type="button"
              aria-label="Interlinear for selected scripture"
              data-tooltip="Interlinear"
              onClick={() => {
                openInterlinear(
                  popup.selection.chapter,
                  popup.selection.verse,
                  popup.passage.numbers
                )
                closeSelection()
              }}
            >
              <BookOpen size={19} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-label="Ask a question about selected scripture"
            data-tooltip="Q&A"
            onClick={() => {
              setQuestionDraft(popup.passage)
              openQuestion('', popup.selection.chapter)
              closeSelection()
            }}
          >
            <MessageCircleQuestion size={19} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Sermon notes for selected scripture"
            data-tooltip="Sermon notes"
            disabled={!ready}
            onClick={() => {
              setSermonPassage(popup.passage)
              setActiveTab('sermons')
              setNotesOpen(true)
              setMobileView('notes')
              if (!selectedSermon) void addSermon()
              closeSelection()
            }}
          >
            <NotebookPen size={19} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={
              selectionRead ? 'Selected scripture already read' : 'Mark selected scripture as read'
            }
            data-tooltip={selectionRead ? 'Already read' : 'Mark as read'}
            disabled={selectionRead}
            onClick={() => {
              void markStudied(popup.selection.chapter, popup.passage.numbers)
              closeSelection()
            }}
          >
            <Check size={19} aria-hidden="true" />
          </button>
        </SelectionActions>
      )}
      <article
        className="bible-reading study-reading"
        ref={readerRef}
        aria-labelledby="chapter-title"
        style={style}
      >
        <div className="study-reader-header" ref={stickyHeader}>
          <div className="study-reader-toolbar">
            <div className="study-reader-fields">
              <TranslationPicker
                value={c.translation}
                onChange={changeTranslation}
                esvEnabled={c.esvEnabled}
              />
              <label className="study-chapter-search">
                Search chapter
                <span className="study-chapter-search__input">
                  <Search size={15} aria-hidden="true" />
                  <input
                    ref={searchInput}
                    type="search"
                    aria-label="Search chapter"
                    placeholder="Match a word…"
                    value={chapterSearch}
                    onChange={(e) => setChapterSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setChapterSearch('')
                    }}
                  />
                  {chapterSearch && (
                    <button
                      type="button"
                      aria-label="Clear chapter search"
                      onClick={() => {
                        setChapterSearch('')
                        searchInput.current?.focus()
                      }}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  )}
                </span>
              </label>
              {!offline && (
                <label
                  className="strong-toggle"
                  onMouseDown={(event) => {
                    if (popup) event.preventDefault()
                  }}
                >
                  <input
                    type="checkbox"
                    aria-label={c.translation === 'kjv' ? 'Strong’s word study' : 'Word study'}
                    checked={wordStudy}
                    onChange={(e) => {
                      if (popup)
                        studyWords(popup.selection.chapter, popup.word, popup.selection.verse)
                      setWordStudy(e.target.checked)
                    }}
                  />
                  <Languages size={16} aria-hidden="true" /> Word study
                </label>
              )}
            </div>
          </div>
          {searchQuery && (
            <p className="study-chapter-search__status" role="status">
              {searchResults.matches
                ? `${searchResults.matches} ${searchResults.matches === 1 ? 'match' : 'matches'} in ${searchResults.verses} ${searchResults.verses === 1 ? 'verse' : 'verses'}`
                : 'No matching words'}{' '}
              in {c.selectedBook.name} {c.chapter}
            </p>
          )}
        </div>
        {wordStudy && (
          <p className="strong-instructions">
            {c.strongs || c.bereanSpans ? 'Select an underlined phrase or use ' : 'Use '}
            <Languages size={15} aria-hidden="true" /> after a verse to explore its original words.
          </p>
        )}
        {wordSelection && (
          <StrongWordModal selection={wordSelection} onClose={() => setWordSelection(null)} />
        )}
        <p
          className={'study-status study-reader-save' + (ready && !error ? ' sr-only' : '')}
          role="status"
        >
          {!ready
            ? 'Opening local notebook…'
            : error
              ? 'Not saved — see storage error'
              : saving
                ? 'Saving study…'
                : 'Study saved in this browser'}
        </p>
        {error && (
          <p className="study-error" role="alert">
            {error}
          </p>
        )}
        <div className="bible-reading__content">
          <header className="bible-reading__header">
            <p className="tag">
              {c.selectedBook.testament} · {c.translation.toUpperCase()}
            </p>
            <h2
              id="chapter-title"
              ref={headingRef}
              tabIndex={-1}
              onContextMenu={(event) => onChapterContextMenu(event, c.selectedBook.id, c.chapter)}
            >
              {c.selectedBook.name} {c.chapter}
            </h2>
            <p>
              Chapter {c.chapter} of {c.selectedBook.chapterCount} · {c.verses.length} verses
            </p>
          </header>
          {!offline && (
            <details className="bible-study-atlas">
              <summary>People, places & dictionary · {studyEntries.length} linked entries</summary>
              <p>Selected study material for this chapter; coverage is not exhaustive.</p>
              <ul>
                {studyEntries.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      className="il"
                      href={`/atlas/${entry.id}?passage=${encodeURIComponent(passageLabel(c.selectedBook.id, c.chapter, c.verse, c.endVerse))}&translation=${c.translation}`}
                    >
                      {entry.name} — {entry.qualifier}
                    </Link>
                  </li>
                ))}
              </ul>
              {!studyEntries.length && <p>No atlas entries are linked to this chapter yet.</p>}
              <Link
                className="il"
                href={`/atlas?passage=${encodeURIComponent(passageLabel(c.selectedBook.id, c.chapter, c.verse, c.endVerse))}&translation=${c.translation}&scope=passage`}
              >
                Open study atlas for this passage
              </Link>
              {' · '}
              <a
                className="il"
                href={`/atlas-3d/?ref=${encodeURIComponent(passageLabel(c.selectedBook.id, c.chapter, c.verse, c.endVerse))}&translation=${c.translation}`}
              >
                View passage on the 3D map
              </a>
            </details>
          )}
          {p.mode === 'passage' && !searchQuery && (
            <div className="study-passage-nav">
              <button disabled={sectionIndex === 0} onClick={() => jumpSection(sectionIndex - 1)}>
                Previous passage
              </button>
              <span>
                {sectionIndex + 1} / {sections.length}
              </span>
              <button
                disabled={sectionIndex >= sections.length - 1}
                onClick={() => jumpSection(sectionIndex + 1)}
              >
                Next passage
              </button>
              <button onClick={markSection}>
                {currentSection.every((n) => history?.completed.includes(n))
                  ? 'Mark passage unread'
                  : 'Mark passage read'}
              </button>
            </div>
          )}
          <VerseText
            chapter={c}
            onAnalysis={(verse) => openAnalysis(c, verse)}
            studyEntries={offline ? [] : studyEntries}
            onEntitySelect={openEntity}
            selectedEntity={activeTab === 'explainer' && notesOpen ? entitySelection : null}
            wordStudy={wordStudy}
            onWordSelect={(word, verse) => studyWords(c, word, verse)}
            preferences={p}
            annotations={chapterAnnotations(c)}
            questions={chapterQuestions(c)}
            onQuestion={openQuestion}
            onSelect={(verse, annotation) => selectVerse(c, verse, annotation)}
            section={p.mode === 'passage' && !searchQuery ? currentSection : undefined}
            searchQuery={searchQuery}
            onThread={activeTab === 'threads' ? (verse) => openThreads(c, verse) : undefined}
            activeThread={activeTab === 'threads' && notesOpen ? threadTarget : null}
            onInterlinear={
              activeTab === 'interlinear' ? (verse) => openInterlinear(c, verse) : undefined
            }
          />
          <div ref={endRef} className="study-end-marker" aria-hidden="true" />
          {p.continuous && p.mode !== 'passage' && !searchQuery && (
            <>
              {extra.map((chapter) => (
                <section
                  key={`${chapter.selectedBook.id}:${chapter.chapter}`}
                  className="study-continued"
                >
                  <h2>
                    <Link
                      onContextMenu={(event) =>
                        onChapterContextMenu(event, chapter.selectedBook.id, chapter.chapter)
                      }
                      href={passageUrl(
                        chapter.selectedBook.id,
                        chapter.chapter,
                        chapter.translation
                      )}
                    >
                      {passageLabel(chapter.selectedBook.id, chapter.chapter)}
                    </Link>
                  </h2>
                  <VerseText
                    chapter={{ ...chapter, verse: -1 }}
                    onAnalysis={(verse) => openAnalysis(chapter, verse)}
                    studyEntries={offline ? [] : chapter.studyEntries}
                    onEntitySelect={openEntity}
                    selectedEntity={activeTab === 'explainer' && notesOpen ? entitySelection : null}
                    onThread={
                      activeTab === 'threads' ? (verse) => openThreads(chapter, verse) : undefined
                    }
                    activeThread={activeTab === 'threads' && notesOpen ? threadTarget : null}
                    onInterlinear={
                      activeTab === 'interlinear'
                        ? (verse) => openInterlinear(chapter, verse)
                        : undefined
                    }
                    wordStudy={wordStudy}
                    onWordSelect={(word, verse) => studyWords(chapter, word, verse)}
                    preferences={p}
                    annotations={chapterAnnotations(chapter)}
                    questions={chapterQuestions(chapter)}
                    onQuestion={openQuestion}
                    onSelect={(verse, annotation) => selectVerse(chapter, verse, annotation)}
                  />
                  <button
                    onClick={() =>
                      void recordReading(
                        {
                          book: chapter.selectedBook.id,
                          chapter: chapter.chapter,
                          translation: chapter.translation,
                          verse: chapter.verseNumbers[0],
                        },
                        { completed: chapter.verseNumbers }
                      )
                    }
                  >
                    Mark {passageLabel(chapter.selectedBook.id, chapter.chapter)} read
                  </button>
                </section>
              ))}
              <div ref={loadRef} className="study-load-next">
                {loadError && <p role="alert">{loadError}</p>}
                {next && (
                  <button disabled={loading} onClick={() => void loadNext()}>
                    {loading ? 'Loading chapter…' : `Continue to ${next.label}`}
                  </button>
                )}
              </div>
            </>
          )}
          <nav className="bible-reading__pagination" aria-label="Chapter navigation">
            {c.previous ? (
              <Link
                href={
                  c.previous.href + (activeTab === 'threads' ? `&threads=${threadDirection}` : '')
                }
                aria-label={`Previous chapter: ${c.previous.label}`}
              >
                <ArrowLeft size={16} />
                <span>
                  <small>Previous chapter</small>
                  {c.previous.label}
                </span>
              </Link>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="bible-reading__mark-read"
              disabled={!ready || saving || chapterRead}
              onClick={() =>
                void recordReading(
                  {
                    book: c.selectedBook.id,
                    chapter: c.chapter,
                    translation: c.translation,
                    verse: latestVerse.current,
                  },
                  { completed: c.verseNumbers }
                )
              }
            >
              <Check size={16} aria-hidden="true" />
              {chapterRead ? 'Read' : 'Mark as read'}
            </button>
            {c.next ? (
              <Link
                href={c.next.href + (activeTab === 'threads' ? `&threads=${threadDirection}` : '')}
                aria-label={`Next chapter: ${c.next.label}`}
                onClick={async (event) => {
                  if (
                    !ready ||
                    error ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return
                  event.preventDefault()
                  const href = event.currentTarget.getAttribute('href')!
                  if (await markStudied(c, c.verseNumbers)) router.visit(href)
                }}
              >
                <span>
                  <small>Next chapter</small>
                  {c.next.label}
                </span>
                <ArrowRight size={16} />
              </Link>
            ) : (
              <span />
            )}
          </nav>
          <p className="bible-reading__source">
            {c.translationName} · {c.copyright}{' '}
            {c.translation === 'lsv' && (
              <a className="il" href="https://creativecommons.org/licenses/by-sa/4.0/">
                CC BY-SA 4.0
              </a>
            )}{' '}
            ·{' '}
            <a className="il" href={translationSourceUrl(c.translation)}>
              Text source
            </a>
            <br />
            Section headings are editorial reading aids. Supplemental headings from the Berean
            Standard Bible via{' '}
            <a className="il" href="https://github.com/DaveWyborn/scripture-scribbles">
              Scripture Scribbles
            </a>
            .
          </p>
        </div>
        {p.readingBar !== 'off' && <ReadingGuide preferences={p} readerRef={readerRef} />}
      </article>
      {notesOpen && (
        <div className="study-mobile-tabs">
          <button aria-pressed={mobileView === 'bible'} onClick={() => setMobileView('bible')}>
            Bible
          </button>
          <button aria-pressed={mobileView === 'notes'} onClick={() => setMobileView('notes')}>
            Notes
          </button>
        </div>
      )}
      <aside
        className="study-tools-pane"
        aria-label="Study pane"
        data-collapsed={!notesOpen}
        hidden={visibleTabs.length === 0}
      >
        <div className="study-tools-header">
          <div className="study-tools-tabs" role="tablist" aria-label="Study tools">
            {visibleTabs.map(({ id, label, icon: Icon }, index) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`study-tool-${id}`}
                aria-label={label}
                data-tooltip={label}
                aria-selected={activeTab === id}
                aria-controls={`study-tool-panel-${id}`}
                tabIndex={activeTab === id ? 0 : -1}
                onClick={() => selectTool(id)}
                onKeyDown={(event) => {
                  const direction = ['ArrowRight', 'ArrowDown'].includes(event.key)
                    ? 1
                    : ['ArrowLeft', 'ArrowUp'].includes(event.key)
                      ? -1
                      : 0
                  if (!direction && !['Home', 'End'].includes(event.key)) return
                  event.preventDefault()
                  const nextTab =
                    event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? visibleTabs.length - 1
                        : (index + direction + visibleTabs.length) % visibleTabs.length
                  selectTool(visibleTabs[nextTab].id)
                  document.getElementById(`study-tool-${visibleTabs[nextTab].id}`)?.focus()
                }}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="tool-label">{label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="study-pane-toggle"
            aria-label={notesOpen ? 'Collapse study pane' : 'Expand study pane'}
            data-tooltip={notesOpen ? 'Collapse study pane' : 'Expand study pane'}
            aria-expanded={notesOpen}
            aria-controls="study-pane-content"
            onClick={() => {
              if (notesOpen) setTemporaryTab(null)
              setNotesOpen(!notesOpen)
              setMobileView(notesOpen ? 'bible' : 'notes')
            }}
          >
            {notesOpen ? (
              <PanelRightClose size={18} aria-hidden="true" />
            ) : (
              <>
                <PanelRightOpen size={18} aria-hidden="true" />
                <span className="tool-label">Study</span>
              </>
            )}
          </button>
        </div>
        <div id="study-pane-content" className="study-tools-content" hidden={!notesOpen}>
          <section
            id="study-tool-panel-analysis"
            role="tabpanel"
            aria-labelledby="study-tool-analysis"
            hidden={activeTab !== 'analysis'}
            tabIndex={0}
          >
            {activeTab === 'analysis' && notesOpen && (
              <ReaderAnalysis
                chapter={analysis.chapter}
                start={analysis.start}
                end={analysis.end}
                onPassage={(start, end) => {
                  void markStudied(
                    analysis.chapter,
                    analysis.chapter.verseNumbers.filter((n) => n >= start && n <= end)
                  )
                  setAnalysisTarget({ chapter: analysis.chapter, start, end })
                  if (analysis.chapter === c) {
                    const index = sections.findIndex((section) => section.includes(start))
                    if (index >= 0) jumpSection(index)
                  }
                }}
              />
            )}
          </section>
          <section
            id="study-tool-panel-interlinear"
            role="tabpanel"
            aria-labelledby="study-tool-interlinear"
            hidden={activeTab !== 'interlinear'}
            tabIndex={0}
          >
            {activeTab === 'interlinear' && notesOpen && (
              <ReaderInterlinear
                key={`${interlinearTarget.chapter.selectedBook.id}:${interlinearTarget.chapter.chapter}`}
                chapter={interlinearTarget.chapter}
                verse={interlinearTarget.verse}
                onVerse={(verse) => setInterlinearTarget({ ...interlinearTarget, verse })}
              />
            )}
          </section>
          <section
            id="study-tool-panel-resources"
            role="tabpanel"
            aria-labelledby="study-tool-resources"
            hidden={activeTab !== 'resources'}
            tabIndex={0}
          >
            {activeTab === 'resources' && notesOpen && (
              <ReaderResources key={`${c.selectedBook.id}:${c.chapter}`} chapter={c} />
            )}
          </section>
          <section
            id="study-tool-panel-explainer"
            role="tabpanel"
            aria-labelledby="study-tool-explainer"
            hidden={activeTab !== 'explainer'}
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || event.defaultPrevented || !entitySelection) return
              if (event.target instanceof Element && event.target.closest('dialog')) return
              event.preventDefault()
              setMobileView('bible')
              requestAnimationFrame(() => {
                const trigger = explainerTrigger.current
                const target = trigger?.isConnected ? trigger : headingRef.current
                target?.focus()
              })
            }}
          >
            <ReaderExplainer translation={c.translation} selection={entitySelection} />
          </section>
          <section
            id="study-tool-panel-threads"
            role="tabpanel"
            aria-labelledby="study-tool-threads"
            hidden={activeTab !== 'threads'}
            tabIndex={0}
          >
            {activeTab === 'threads' && notesOpen && (
              <ReaderThreads
                key={`${threadTarget.chapter.selectedBook.id}:${threadTarget.chapter.chapter}`}
                chapter={threadTarget.chapter}
                verse={threadTarget.verse}
                direction={threadDirection}
                onVerse={(verse) => {
                  setThreadTarget({ ...threadTarget, verse })
                  rememberThread(threadTarget.chapter, verse)
                }}
                onDirection={(direction) => {
                  setThreadDirection(direction)
                  rememberThread(threadTarget.chapter, threadTarget.verse, direction)
                }}
              />
            )}
          </section>
          <section
            id="study-tool-panel-sermons"
            className="study-sermon-pane"
            role="tabpanel"
            aria-labelledby="study-tool-sermons"
            hidden={activeTab !== 'sermons'}
            tabIndex={0}
          >
            <div className="study-panel-heading">
              <h2>Sermon notes</h2>
            </div>
            <p className="study-status" role="status">
              {saving
                ? 'Saving…'
                : error
                  ? 'Not saved — see storage error'
                  : 'Saved in this browser'}
            </p>
            <fieldset className="study-fieldset" disabled={!ready}>
              <label>
                Find sermon
                <input
                  type="search"
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                />
              </label>
              <label>
                Open sermon
                <select
                  value={selectedSermon?.id ?? ''}
                  onChange={(e) => setSermonId(e.target.value)}
                >
                  <option value="" disabled>
                    Select a sermon
                  </option>
                  {data.sermons
                    .filter(
                      (s) =>
                        s.id === selectedSermon?.id ||
                        `${s.title} ${s.speaker}`.toLowerCase().includes(bookSearch.toLowerCase())
                    )
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title || 'Untitled sermon'} · {s.date}
                      </option>
                    ))}
                </select>
              </label>
              <button onClick={() => void addSermon()}>New sermon note</button>
              {selectedSermon ? (
                <SermonEditor
                  key={selectedSermon.id}
                  sermon={selectedSermon}
                  selectedPassage={sermonPassage}
                  onInsertSelection={() => setSermonPassage(null)}
                  passage={{
                    book: c.selectedBook.id,
                    chapter: c.chapter,
                    translation: c.translation,
                    numbers: c.verseNumbers,
                    verses: c.verses,
                  }}
                />
              ) : (
                <p className="study-empty">
                  Create a note to write beside this chapter and insert verses.
                </p>
              )}
            </fieldset>
          </section>
          <section
            id="study-tool-panel-qa"
            role="tabpanel"
            aria-labelledby="study-tool-qa"
            hidden={activeTab !== 'qa'}
            tabIndex={0}
          >
            <StudyQuestions
              questions={data.questions.filter(
                (q) => q.book === questionChapter.book && q.chapter === questionChapter.chapter
              )}
              chapterLabel={passageLabel(questionChapter.book, questionChapter.chapter)}
              draft={questionDraft}
              ready={ready}
              activeId={questionId}
              visible={activeTab === 'qa' && notesOpen && mobileView === 'notes'}
              onActive={setQuestionId}
              onCloseDraft={() => setQuestionDraft(null)}
            />
          </section>
          <section
            id="study-tool-panel-annotations"
            role="tabpanel"
            aria-labelledby="study-tool-annotations"
            hidden={activeTab !== 'annotations'}
            tabIndex={0}
          >
            <div className="study-panel-heading">
              <h2>Annotations</h2>
              <button
                type="button"
                className="study-primary"
                disabled={!ready}
                onClick={() => selectVerse(c, currentSection[0])}
              >
                Annotate passage
              </button>
            </div>
            {selection ? (
              <StudyAnnotation
                key={`${annotationDraft}:${data.activeSet}`}
                data={data}
                book={selection.chapter.selectedBook.id}
                chapter={selection.chapter.chapter}
                translation={c.translation}
                numbers={selection.chapter.verseNumbers}
                verses={selection.chapter.verses}
                selected={selection.verse}
                selectedEnd={selection.endVerse}
                selectedQuote={selection.quote}
                focusOnOpen={selection.focusOnOpen}
                onRangeChange={(verse, endVerse) =>
                  setSelection({ ...selection, verse, endVerse, quote: undefined })
                }
                annotation={selection.annotation}
                onClose={() => setSelection(null)}
              />
            ) : (
              <>
                <p className="study-status">
                  {passageLabel(c.selectedBook.id, c.chapter)} · {data.activeSet}
                </p>
                <p className="study-empty">
                  Tap a verse number in Bible, select text or choose Annotate passage to add a note.
                </p>
                <div className="study-note-list">
                  {[c, ...extra].flatMap((chapter) =>
                    chapterAnnotations(chapter).map((annotation) => (
                      <article key={annotation.id}>
                        <button
                          type="button"
                          onClick={() => selectVerse(chapter, annotation.start, annotation)}
                        >
                          {passageLabel(
                            annotation.book,
                            annotation.chapter,
                            annotation.start,
                            annotation.end
                          )}
                        </button>
                        {annotation.note && <p className="study-note-text">{annotation.note}</p>}
                        {annotation.tags.length > 0 && (
                          <p className="study-status">{annotation.tags.join(' · ')}</p>
                        )}
                      </article>
                    ))
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </aside>
    </div>
  )
}
