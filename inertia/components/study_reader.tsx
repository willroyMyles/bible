import { recordActivity, useLocalSearchActivity } from '~/hooks/use_activity'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { router } from '@inertiajs/react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  ArrowRight,
  NotebookPen,
  MessageCircleQuestion,
  Highlighter,
  PanelRightClose,
  PanelRightOpen,
  Languages,
  Check,
  Search,
  X,
} from 'lucide-react'
import StudyAnnotation from './study_annotation'
import StudyQuestions from './study_questions'
import SermonEditor, { newSermon } from './sermon_editor'
import { recordReading, updateStudy, useStudy } from '~/hooks/use_study'
import {
  highlightColors,
  passageLabel,
  passageSections,
  passageUrl,
  readerThemes,
  translations,
  type Annotation,
  type ReaderPreferences,
  type Translation,
  type QuestionPassage,
  type StudyQuestion,
} from '../../shared/reader_study.js'
import type { AtlasSummary } from '../../shared/study_atlas'
import '../css/study.css'
import { StrongVerseText, StrongWordModal, type WordSelection } from './strong_word_study'
import type { StrongVerse } from '../../shared/strongs.js'
import { chapterWordMatches } from '../../shared/chapter_search.js'
import ChapterSearchText from './chapter_search_text'

type Book = { id: string; name: string; testament: string; chapterCount: number }
export type ReaderChapter = {
  strongs?: Record<number, StrongVerse>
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
type SelectionPopup = {
  selection: Selection
  word: WordSelection | null
  top: number
  left: number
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
}: {
  chapter: ReaderChapter
  preferences: ReaderPreferences
  annotations: Annotation[]
  questions: StudyQuestion[]
  onQuestion: (id: string) => void
  onSelect: (verse: number, annotation?: Annotation) => void
  section?: number[]
  wordStudy: boolean
  onWordSelect: (selection: WordSelection) => void
  searchQuery?: string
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
                id={`section-${chapter.selectedBook.id}-${chapter.chapter}-${group[0]}`}
              >
                {chapter.verseDetails.find((v) => v.number === group[0])!.heading}
              </h3>
            )}
            <p>
              {group.map((number) => {
                const details = chapter.verseDetails.find((v) => v.number === number)!
                const matches = chapterWordMatches(details.text, searchQuery)
                const renderText = (value: string, offset = 0) => (
                  <ChapterSearchText text={value} matches={matches} offset={offset} />
                )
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
                      {wordStudy && chapter.translation === 'kjv' ? (
                        <StrongVerseText
                          text={details.text}
                          data={chapter.strongs?.[number]}
                          reference={passageLabel(chapter.selectedBook.id, chapter.chapter, number)}
                          onSelect={onWordSelect}
                          renderText={renderText}
                        />
                      ) : (
                        renderText(details.text)
                      )}
                    </span>{' '}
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
  studyEntries,
  readerRef,
  headingRef,
}: {
  chapter: ReaderChapter
  studyEntries: AtlasSummary[]
  readerRef: RefObject<HTMLElement | null>
  headingRef: RefObject<HTMLHeadingElement | null>
}) {
  const { data, ready, saving, error } = useStudy()
  const p = data.preferences
  const [notesOpen, setNotesOpen] = useState(true)
  const [wordStudy, setWordStudy] = useState(false)
  const [wordSelection, setWordSelection] = useState<WordSelection | null>(null)
  const [activeTab, setActiveTab] = useState<StudyTab>('sermons')
  const [mobileView, setMobileView] = useState('bible')
  const [sermonId, setSermonId] = useState('')
  const [sermonPassage, setSermonPassage] = useState<QuestionPassage | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [annotationDraft, setAnnotationDraft] = useState(0)
  const [popup, setPopup] = useState<SelectionPopup | null>(null)
  const [questionDraft, setQuestionDraft] = useState<QuestionPassage | null>(null)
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
  const history = data.history.find(
    (h) =>
      h.book === c.selectedBook.id && h.chapter === c.chapter && h.translation === c.translation
  )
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

  useEffect(() => {
    if (!ready || initialized.current) return
    initialized.current = true
    const saved = progressRef.current.find(
      (h) =>
        h.book === c.selectedBook.id && h.chapter === c.chapter && h.translation === c.translation
    )
    const verse = c.verse ?? saved?.verse ?? 1
    latestVerse.current = verse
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
    void recordReading({
      book: c.selectedBook.id,
      chapter: c.chapter,
      translation: c.translation,
      verse,
    })
    const timer = window.setTimeout(() => {
      if (verse > 1)
        readerRef.current?.querySelector(`#verse-${verse}`)?.scrollIntoView({ block: 'center' })
    }, 100)
    return () => window.clearTimeout(timer)
  }, [ready, c, readerRef, sections])

  useEffect(() => {
    if (!ready) return
    const reader = readerRef.current
    let timer: ReturnType<typeof setTimeout>
    const savePosition = () => {
      if (searchQuery) return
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
      if (
        verse === latestVerse.current &&
        visible.dataset.readingBook === c.selectedBook.id &&
        Number(visible.dataset.readingChapter) === c.chapter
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
            c.verseNumbers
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
        const textElement = element.querySelector('.strong-scripture-text') ?? element
        if (!range.intersectsNode(textElement)) return []
        const part = document.createRange()
        part.selectNodeContents(textElement)
        if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0)
          part.setStart(range.startContainer, range.startOffset)
        if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0)
          part.setEnd(range.endContainer, range.endOffset)
        const quote = part.toString().trim()
        const prefix = document.createRange()
        prefix.selectNodeContents(textElement)
        prefix.setEnd(part.startContainer, part.startOffset)
        const startOffset = prefix.toString().length
        const verse = element.closest<HTMLElement>('[data-reading-verse]')!
        return quote
          ? [{ verse, quote, startOffset, endOffset: startOffset + part.toString().length }]
          : []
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
      const ids = [
        ...new Set(
          passages.flatMap(
            (part) =>
              chapter.strongs?.[Number(part.verse.dataset.readingVerse)]?.spans
                ?.filter((span) => span.start < part.endOffset && span.end > part.startOffset)
                .flatMap((span) => span.ids) ?? []
          )
        ),
      ]
      const source = passages
        .map((part) => chapter.strongs?.[Number(part.verse.dataset.readingVerse)])
        .find((verse) => verse?.spans === null)
      setPopup({
        selection: nextSelection,
        word:
          chapter.translation === 'kjv' && (ids.length || source)
            ? {
                ids,
                phrase: nextSelection.quote!,
                reference: passageLabel(
                  chapter.selectedBook.id,
                  chapter.chapter,
                  nextSelection.verse,
                  nextSelection.endVerse
                ),
                source,
              }
            : null,
        left: Math.max(8, Math.min(window.innerWidth - 200, rect.left + rect.width / 2 - 96)),
        top: Math.max(
          8,
          Math.min(window.innerHeight - 56, rect.top >= 60 ? rect.top - 52 : rect.bottom + 8)
        ),
      })
    }
    const dismiss = () => setPopup(null)
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss()
    }
    const outside = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.study-selection-popup'))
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
      currentSection,
      currentSection.every((n) => history?.completed.includes(n))
    )
  const jumpSection = (index: number) => {
    setSectionIndex(index)
    const verse = sections[index][0]
    latestVerse.current = verse
    void recordReading({
      book: c.selectedBook.id,
      chapter: c.chapter,
      translation: c.translation,
      verse,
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
      className={`study-reader-shell ${notesOpen ? 'study-reader-shell--split' : 'study-reader-shell--collapsed'}`}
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
      {popup &&
        createPortal(
          <div
            className="study-selection-popup"
            role="group"
            aria-label="Selected scripture actions"
            style={{ top: popup.top, left: popup.left }}
            onMouseDown={(event) => event.preventDefault()}
          >
            <button
              type="button"
              aria-label="Annotate selected scripture"
              title="Annotate"
              onClick={() => {
                setSelection({ ...popup.selection, focusOnOpen: true })
                setAnnotationDraft((current) => current + 1)
                setActiveTab('annotations')
                setNotesOpen(true)
                setMobileView('notes')
                setPopup(null)
                window.getSelection()?.removeAllRanges()
              }}
            >
              <Highlighter size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Strong’s for selected scripture"
              title={
                popup.word ? 'Strong’s' : 'Strong’s word links are available for tagged KJV text'
              }
              disabled={!popup.word}
              onClick={() => {
                setWordSelection(popup.word)
                setPopup(null)
                window.getSelection()?.removeAllRanges()
              }}
            >
              <Languages size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Ask a question about selected scripture"
              title="Q&A"
              onClick={() => {
                const selected = popup.selection
                setQuestionDraft({
                  book: selected.chapter.selectedBook.id,
                  chapter: selected.chapter.chapter,
                  translation: selected.chapter.translation,
                  start: selected.verse,
                  end: selected.endVerse,
                  quote: selected.quote!,
                })
                openQuestion('', selected.chapter)
                setPopup(null)
                window.getSelection()?.removeAllRanges()
              }}
            >
              <MessageCircleQuestion size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Sermon notes for selected scripture"
              title="Sermon notes"
              disabled={!ready}
              onClick={() => {
                const selected = popup.selection
                setSermonPassage({
                  book: selected.chapter.selectedBook.id,
                  chapter: selected.chapter.chapter,
                  translation: selected.chapter.translation,
                  start: selected.verse,
                  end: selected.endVerse,
                  quote: selected.quote!,
                })
                setActiveTab('sermons')
                setNotesOpen(true)
                setMobileView('notes')
                if (!selectedSermon) void addSermon()
                setPopup(null)
                window.getSelection()?.removeAllRanges()
              }}
            >
              <NotebookPen size={19} aria-hidden="true" />
            </button>
          </div>,
          document.body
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
              <label className="study-version">
                Translation
                <select
                  aria-label="Translation"
                  value={c.translation}
                  onChange={(e) =>
                    router.visit(
                      passageUrl(c.selectedBook.id, c.chapter, e.target.value as Translation)
                    )
                  }
                >
                  {translations.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.code.toUpperCase()} · {t.name}
                    </option>
                  ))}
                </select>
              </label>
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
            </div>
            <Link href="/study-notes">My study</Link>
            {c.translation === 'kjv' && (
              <label className="strong-toggle">
                <input
                  type="checkbox"
                  checked={wordStudy}
                  onChange={(e) => setWordStudy(e.target.checked)}
                />
                Strong’s word study
              </label>
            )}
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
          <p className="strong-muted">
            Select an underlined word or phrase to explore its original-language entries.
          </p>
        )}
        {wordSelection && (
          <StrongWordModal selection={wordSelection} onClose={() => setWordSelection(null)} />
        )}
        <p className="study-status study-reader-save" role="status">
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
            <h2 id="chapter-title" ref={headingRef} tabIndex={-1}>
              {c.selectedBook.name} {c.chapter}
            </h2>
            <p>
              Chapter {c.chapter} of {c.selectedBook.chapterCount} · {c.verses.length} verses
            </p>
          </header>
          <details className="bible-study-atlas">
            <summary>People, places & dictionary · {studyEntries.length} reviewed entries</summary>
            <p>Selected study material for this chapter; coverage is not exhaustive.</p>
            <ul>
              {studyEntries.map((entry) => (
                <li key={entry.id}>
                  <Link
                    className="il"
                    href={`/atlas/${entry.id}?passage=${encodeURIComponent(passageLabel(c.selectedBook.id, c.chapter, c.verse, c.endVerse))}`}
                  >
                    {entry.name} — {entry.qualifier}
                  </Link>
                </li>
              ))}
            </ul>
            {!studyEntries.length && <p>No entries have been reviewed for this chapter yet.</p>}
            <Link
              className="il"
              href={`/atlas?passage=${encodeURIComponent(passageLabel(c.selectedBook.id, c.chapter, c.verse, c.endVerse))}&scope=passage`}
            >
              Open study atlas for this passage
            </Link>
          </details>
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
            wordStudy={wordStudy}
            onWordSelect={setWordSelection}
            preferences={p}
            annotations={chapterAnnotations(c)}
            questions={chapterQuestions(c)}
            onQuestion={openQuestion}
            onSelect={(verse, annotation) => selectVerse(c, verse, annotation)}
            section={p.mode === 'passage' && !searchQuery ? currentSection : undefined}
            searchQuery={searchQuery}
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
                    wordStudy={wordStudy}
                    onWordSelect={setWordSelection}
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
                        chapter.verseNumbers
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
              <Link href={c.previous.href} aria-label={`Previous chapter: ${c.previous.label}`}>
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
                  c.verseNumbers
                )
              }
            >
              <Check size={16} aria-hidden="true" />
              {chapterRead ? 'Read' : 'Mark as read'}
            </button>
            {c.next ? (
              <Link href={c.next.href} aria-label={`Next chapter: ${c.next.label}`}>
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
            <a
              className="il"
              href={
                c.translation === 'kjv'
                  ? 'https://github.com/aruljohn/Bible-kjv'
                  : 'https://github.com/DaveWyborn/scripture-scribbles'
              }
            >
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
      <aside className="study-tools-pane" aria-label="Study pane" data-collapsed={!notesOpen}>
        <div className="study-tools-header">
          <div className="study-tools-tabs" role="tablist" aria-label="Study tools">
            {studyTabs.map(({ id, label, icon: Icon }, index) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`study-tool-${id}`}
                aria-label={label}
                title={label}
                aria-selected={activeTab === id}
                aria-controls={`study-tool-panel-${id}`}
                tabIndex={activeTab === id ? 0 : -1}
                onClick={() => {
                  setActiveTab(id)
                  setNotesOpen(true)
                  setMobileView('notes')
                }}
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
                        ? studyTabs.length - 1
                        : (index + direction + studyTabs.length) % studyTabs.length
                  setActiveTab(studyTabs[nextTab].id)
                  setNotesOpen(true)
                  setMobileView('notes')
                  document.getElementById(`study-tool-${studyTabs[nextTab].id}`)?.focus()
                }}
              >
                <Icon size={19} aria-hidden="true" />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="study-pane-toggle"
            aria-label={notesOpen ? 'Collapse study pane' : 'Expand study pane'}
            title={notesOpen ? 'Collapse study pane' : 'Expand study pane'}
            aria-expanded={notesOpen}
            aria-controls="study-pane-content"
            onClick={() => {
              setNotesOpen(!notesOpen)
              setMobileView(notesOpen ? 'bible' : 'notes')
            }}
          >
            {notesOpen ? (
              <PanelRightClose size={18} aria-hidden="true" />
            ) : (
              <PanelRightOpen size={18} aria-hidden="true" />
            )}
          </button>
        </div>
        <div id="study-pane-content" className="study-tools-content" hidden={!notesOpen}>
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
                  Select text in the middle pane or choose Annotate passage to add a note.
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
