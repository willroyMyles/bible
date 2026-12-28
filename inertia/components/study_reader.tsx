import SelectedVerses from './selected_verses'
import NextChapter from './next_chapter'
import type { SelectionPopup } from './reader_verses'
import { usePositionSaver, firstVisibleVerse } from '~/hooks/use_position_saver'
import { usePanelPresence } from '~/hooks/use_panel_presence'
import { useReadingProgress } from '~/hooks/use_reading_progress'
import { useContinuousChapters } from '~/hooks/use_continuous_chapters'
import { verseWords, wordLinks, SelectionActions, VerseText, ReadingGuide } from './reader_verses'
import { ReadingDialog, QueuedPassage, QueueButton } from './reading_list'
import { changeParallel, ParallelPicker, readingTime } from './parallel_reading'
import { chronological, planUrl, planOverview } from '../../shared/reading_plan.js'
import { useAvailableBundles, useDownloadedBundles } from './offline_download'
import { formatNumber } from '../../shared/format_number.js'
import { captureReadingPosition } from '~/lib/reading_position'
import { useOffline } from '~/hooks/use_offline'
import { readReaderState, writeReaderState, useReaderState } from '~/hooks/use_reader_workspace'
import { recordActivity, useLocalSearchActivity } from '~/hooks/use_activity'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react'
import { Link } from '@adonisjs/inertia/react'
import { router, usePage } from '@inertiajs/react'
import {
  Bookmark,
  BookOpen,
  Waypoints,
  ArrowLeft,
  NotebookPen,
  FilePenLine,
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
import { Notebook } from './global_notebook'
import { noteHref } from '~/lib/notebook'
import SermonEditor, { newSermon } from './sermon_editor'
import { markStudied, recordReading, updateStudy, useStudy } from '~/hooks/use_study'
import {
  isTranslation,
  type ReadingTarget,
  passageLabel,
  passageSections,
  passageUrl,
  readerThemes,
  translationSourceUrl,
  type Annotation,
  type Translation,
  type SelectedPassage,
} from '../../shared/reader_study.js'
import type { ReaderAtlasEntry } from '../../shared/study_atlas'
import ReaderExplainer, { type EntitySelection } from './reader_explainer'
import ReaderAnalysis, { analysisRange } from './reader_analysis'
import '../css/study.css'
import { StrongWordModal, type WordSelection } from './strong_word_study'
import type { StrongVerse, WordSpan } from '../../shared/strongs.js'
import { chapterWordMatches } from '../../shared/chapter_search.js'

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
  { id: 'threads', label: 'Cross-references', icon: Waypoints },
  { id: 'interlinear', label: 'Interlinear', icon: Languages },
  { id: 'resources', label: 'Online resources', icon: LibraryBig },
  { id: 'sermons', label: 'Sermon notes', icon: FilePenLine },
  { id: 'qa', label: 'Notebook', icon: NotebookPen },
] as const
type StudyTab = (typeof studyTabs)[number]['id']

export type Selection = {
  chapter: ReaderChapter
  verse: number
  endVerse: number
  quote?: string
  annotation?: Annotation
  focusOnOpen?: boolean
  queueVerse?: number
}
function selectedPassage(selection: Selection | null): SelectedPassage | null {
  if (!selection) return null
  const { chapter, verse: start, endVerse: end, quote } = selection
  const verses = chapter.verseDetails.filter((v) => v.number >= start && v.number <= end)
  return {
    book: chapter.selectedBook.id,
    chapter: chapter.chapter,
    translation: chapter.translation,
    start,
    end,
    quote: quote ?? verses.map((v) => v.text).join(' '),
    numbers: verses.map((v) => v.number),
  }
}

export default function StudyReader({
  singlePane,
  chapterButton,
  onOpenBooks,
  chapter: c,
  onChapterContextMenu,
  studyEntries,
  readerRef,
  headingRef,
}: {
  singlePane: boolean
  chapterButton: ReactNode
  onOpenBooks: () => void
  chapter: ReaderChapter
  onChapterContextMenu: (event: React.MouseEvent, book: string, chapter: number) => void
  studyEntries: ReaderAtlasEntry[]
  readerRef: RefObject<HTMLElement | null>
  headingRef: RefObject<HTMLHeadingElement | null>
}) {
  const { data, ready, saving, error } = useStudy()
  const offline = useOffline()
  const bundles = useAvailableBundles()
  const downloaded = useDownloadedBundles()
  const local = !!usePage().props.offlineBundles
  const needsAtlas = local && !offline && !downloaded?.includes('atlas')
  function loadOnlineTools() {
    router.reload({ headers: { 'X-Bible-Online': '1' } })
  }
  const hasWords = bundles.includes('words')
  const hasReferences = bundles.includes('references')
  const hasAtlas = bundles.includes('atlas')
  const readerParams = new URL(usePage().url, 'https://bible.local').searchParams
  const chronologicalMode = readerParams.get('plan') === 'chronological'
  const queued = readerParams.get('queue') === '1'
  const planIndex = chronologicalMode
    ? chronological.findIndex((ch) => ch.book === c.selectedBook.id && ch.chapter === c.chapter)
    : -1
  const planChapter = chronological[planIndex]
  const planStep = (offset: number) => {
    const step = chronological[planIndex + offset]
    return step
      ? { label: passageLabel(step.book, step.chapter), href: planUrl(step, c.translation) }
      : null
  }
  const p = data.preferences
  const continuous = p.continuous && !planChapter
  const [savedParallel, setParallel] = useReaderState<Translation | ''>('parallel', '')
  const parallel =
    isTranslation(savedParallel) &&
    savedParallel !== c.translation &&
    bundles.includes(savedParallel)
      ? savedParallel
      : undefined
  const [saveTarget, setSaveTarget] = useState<ReadingTarget | null>(null)
  const [paneOpen, setNotesOpen] = useReaderState('pane-open', !!c.threads)
  const [temporaryTab, setTemporaryTab] = useState<StudyTab | null>(null)
  const visibleTabs = studyTabs
    .filter(({ id }) => {
      if (id === 'analysis' || id === 'threads') return hasReferences
      if (id === 'interlinear') return hasWords
      if (id === 'explainer') return hasAtlas
      return true
    })
    .filter((tab) => !p.hiddenTabs?.includes(tab.id) || tab.id === temporaryTab)
    .map((tab) =>
      (offline || downloaded) && tab.id === 'resources' ? { ...tab, label: 'Saved resources' } : tab
    )
  const hasStudyRow = singlePane && visibleTabs.length > 0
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
      // On phones the document scrolls with the passage, including when we switch panes.
      if (window.matchMedia('(max-width: 720px)').matches)
        panel?.closest('.study-tools-pane')?.scrollIntoView({ block: 'start' })
    })
    void recordActivity({ event: 'wordLookups' })
  }
  const [showWords, setWordStudy] = useReaderState('word-study', false)
  const [guideEnabled, setGuideEnabled] = useReaderState('word-guide', false)
  const showGuide = hasWords && guideEnabled
  const wordStudy = hasWords && showWords
  const [wordSelection, setWordSelection] = useState<WordSelection | null>(null)
  const [savedTab, saveTab] = useReaderState<StudyTab | 'annotations'>(
    'active-tab',
    c.threads ? 'threads' : 'analysis'
  )
  const activeTab =
    visibleTabs.find((tab) => tab.id === temporaryTab)?.id ??
    visibleTabs.find((tab) => tab.id === (savedTab === 'annotations' ? 'qa' : savedTab))?.id ??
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
  const viewingBible = singlePane && mobileView === 'bible'
  const contentRef = useRef<HTMLDivElement>(null)
  const showingTools = notesOpen && !viewingBible
  const renderTools = usePanelPresence(showingTools, contentRef)
  const returnToVerse = useRef<ReturnType<typeof captureReadingPosition>>(undefined)
  function setMobileView(next: 'bible' | 'notes') {
    if (mobileView !== next && singlePane) {
      if (next === 'notes') returnToVerse.current = captureReadingPosition(readerRef.current)
      else {
        const content = contentRef.current
        if (content)
          content.style.setProperty('--exit-top', content.getBoundingClientRect().top + 'px')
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
  function closeTools() {
    setTemporaryTab(null)
    setNotesOpen(false)
    setMobileView('bible')
  }

  function selectTool(tab: StudyTab) {
    if (tab === 'explainer' && needsAtlas) loadOnlineTools()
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
  const [annotationText, setAnnotationText] = useState('')
  const [annotationDraft, setAnnotationDraft] = useState(0)
  const [textPopup, setTextPopup] = useState<SelectionPopup | null>(null)
  const [picked, setPicked] = useState<SelectionPopup | null>(null)
  const popup = picked ?? textPopup
  const sparse =
    picked &&
    picked.selection.chapter.verseNumbers.some(
      (n) =>
        n > picked.passage.start && n < picked.passage.end && !picked.passage.numbers.includes(n)
    )
  function pickNumbers(chapter: ReaderChapter, numbers: number[]) {
    setTextPopup(null)
    window.getSelection()?.removeAllRanges()
    if (!numbers.length) {
      setPicked(null)
      return
    }
    const verses = chapter.verseDetails.filter((v) => numbers.includes(v.number))
    const target = {
      chapter,
      verse: verses[0].number,
      endVerse: verses.at(-1)!.number,
      quote: verses.map((v) => v.text).join(' '),
    }
    const choices = verses.map((v) => verseWords(chapter, v.number))
    setPicked({
      selection: target,
      passage: { ...selectedPassage(target)!, numbers: verses.map((v) => v.number) },
      word: choices.length === 1 ? choices[0] : { ...choices[0], choices },
      rect: null,
      headerBottom: 0,
    })
  }
  function numberActions(chapter: ReaderChapter) {
    const numbers = picked?.selection.chapter === chapter ? picked.passage.numbers : undefined
    return {
      picked: numbers,
      onToggleVerse: (n: number) =>
        pickNumbers(
          chapter,
          numbers?.includes(n) ? numbers.filter((v) => v !== n) : [...(numbers ?? []), n]
        ),
    }
  }
  const [questionDraft, setQuestionDraft] = useState<Selection | null>(null)
  const questionPassage = useMemo(() => selectedPassage(questionDraft), [questionDraft])
  const [notebookSelection, setNotebookSelection] = useState('')
  const [notebookChapter, setNotebookChapter] = useState(c)
  const [composer, setComposer] = useState<'annotation' | 'question' | null>(null)
  const [sectionIndex, setSectionIndex] = useState(0)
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
  const stickyHeader = useRef<HTMLDivElement>(null)
  const { extra, next, loadRef, loadError, loading, loadNext } = useContinuousChapters(
    c,
    continuous && p.mode !== 'passage' && !searchQuery,
    readerRef
  )
  const footer = extra.at(-1) ?? c
  const previousChapter = planChapter ? planStep(-1) : footer.previous
  const nextChapter = planChapter ? planStep(1) : footer.next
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
    if (code === parallel) setParallel(c.translation)
    if (planChapter && code !== 'esv') target.searchParams.set('plan', 'chronological')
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
  const popupTarget = popup && {
    book: popup.passage.book,
    chapter: popup.passage.chapter,
    translation: popup.passage.translation,
    verse: popup.passage.start,
    endVerse: popup.passage.end > popup.passage.start ? popup.passage.end : undefined,
  }
  const selectionRead = popup?.passage.numbers.every((n) => popupHistory?.completed.includes(n))
  const footerVisit =
    footer === c
      ? history
      : data.history.find(
          (h) =>
            h.book === footer.selectedBook.id &&
            h.chapter === footer.chapter &&
            h.translation === footer.translation
        )
  const chapterRead = footer.verseNumbers.every((number) => footerVisit?.completed.includes(number))
  const annotations = data.annotations.filter(
    (a) => a.set === data.activeSet && a.translation === c.translation
  )
  const chapterAnnotations = (chapter: ReaderChapter) =>
    annotations.filter((a) => a.book === chapter.selectedBook.id && a.chapter === chapter.chapter)
  const chapterQuestions = (chapter: ReaderChapter) =>
    data.questions
      .filter((q) => 'book' in q)
      .filter(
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
  usePositionSaver(
    readerRef,
    stickyHeader,
    restoredPosition,
    positionKey,
    c.translation,
    searchQuery,
    !!planChapter
  )
  useEffect(() => {
    if (!ready || initialized.current) return
    initialized.current = true
    const saved = progressRef.current.find(
      (h) =>
        !h.progressOnly &&
        h.book === c.selectedBook.id &&
        h.chapter === c.chapter &&
        h.translation === c.translation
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
    writeReaderState(
      'last-passage',
      planChapter
        ? planUrl(planChapter, c.translation)
        : passageUrl(c.selectedBook.id, c.chapter, c.translation)
    )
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
      } else if (verse > 1)
        node?.scrollIntoView({ block: node.querySelector('.word-guide') ? 'start' : 'center' })
      restoredPosition.current = true
    }, 100)
    return () => window.clearTimeout(timer)
  }, [ready, c, readerRef, sections, positionKey, planChapter])

  useEffect(() => {
    if (!ready) return
    const reader = readerRef.current
    let timer: ReturnType<typeof setTimeout>
    const savePosition = () => {
      if (searchQuery || !reader?.getClientRects().length) return
      const top = window.matchMedia('(max-width: 720px)').matches
        ? 0
        : (reader?.getBoundingClientRect().top ?? 0)
      const visible = firstVisibleVerse(
        reader.querySelectorAll<HTMLElement>('[data-reading-verse]'),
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

  useReadingProgress(
    readerRef,
    stickyHeader,
    c,
    extra,
    p,
    data.history,
    ready && !searchQuery && !(hasStudyRow && notesOpen && mobileView === 'notes'),
    continuous,
    sectionIndex
  )

  useEffect(() => {
    if (!ready) return
    const populateAnnotation = () => {
      if (picked) return
      const selected = window.getSelection()
      const reader = readerRef.current
      if (!reader || !selected || selected.isCollapsed || !selected.rangeCount) {
        // Keep the popup reachable while tabbing from selected scripture into its actions.
        if (!document.activeElement?.closest('.study-selection-popup')) setTextPopup(null)
        return
      }
      const range = selected.getRangeAt(0)
      if (!reader.contains(range.startContainer) || !reader.contains(range.endContainer)) {
        setTextPopup(null)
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
        setTextPopup(null)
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
        setTextPopup(null)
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
      if (notesOpen && activeTab === 'qa' && composer === 'annotation') {
        setNotebookChapter(chapter)
        setSelection((current) => ({ ...current, ...nextSelection, queueVerse: undefined }))
      }
      const rect = range.getBoundingClientRect()
      const readerBounds = reader.getBoundingClientRect()
      if (
        rect.bottom < Math.max(0, readerBounds.top) ||
        rect.top > Math.min(window.innerHeight, readerBounds.bottom)
      ) {
        setTextPopup(null)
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
      setTextPopup({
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
    const dismiss = () => setTextPopup(null)
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPicked(null)
        dismiss()
      }
    }
    const outside = (event: PointerEvent) => {
      if (
        picked &&
        event.target instanceof Element &&
        !event.target.closest('.study-selection-popup, .verse-number, .strong-toggle') &&
        event.target.closest('button, a, input, select, textarea')
      )
        setPicked(null)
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
  }, [activeTab, composer, notesOpen, ready, readerRef, c, extra, picked])

  function closeSelection() {
    setPicked(null)
    setTextPopup(null)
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

  function openNotebook(chapter: ReaderChapter, mode: typeof composer, href = '') {
    setNotebookChapter(chapter)
    setComposer(mode)
    setNotebookSelection(href)
    selectTool('qa')
  }

  function openQuestion(id: string, chapter: ReaderChapter) {
    openNotebook(chapter, null, noteHref('question', id))
  }

  function startAnnotation(target: Selection) {
    setAnnotationText(target.annotation?.note ?? '')
    setAnnotationDraft((current) => current + 1)
    setSelection({ ...target, focusOnOpen: true })
    openNotebook(target.chapter, 'annotation')
  }

  function selectVerse(chapter: ReaderChapter, verse: number, annotation?: Annotation) {
    startAnnotation({
      chapter,
      queueVerse: verse,
      verse: annotation?.start ?? verse,
      endVerse: annotation?.end ?? verse,
      quote: annotation?.quote,
      annotation,
    })
  }

  function compose(mode: 'annotation' | 'question', draftText: string) {
    // Switching tools keeps each draft mounted and carries the passage into a new draft.
    if (mode === 'annotation') {
      if (composer === mode && selection?.annotation) {
        selectVerse(notebookChapter, selection.verse)
        return
      }
      if (!selection?.annotation && !annotationText) setAnnotationText(draftText)
      const verse = notebookChapter === c ? currentSection[0] : notebookChapter.verseNumbers[0]
      const target = selection ??
        questionDraft ?? { chapter: notebookChapter, verse, endVerse: verse }
      setNotebookChapter(target.chapter)
      if (!selection) setSelection({ ...target, annotation: undefined, focusOnOpen: true })
    } else {
      const target = questionDraft ?? selection
      if (target) setNotebookChapter(target.chapter)
      setQuestionDraft(target)
    }
    setComposer(mode)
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
    const finish =
      p.mode === 'passage' &&
      index > sectionIndex &&
      currentSection.some((n) => history?.completed.includes(n))
    void recordReading(
      {
        book: c.selectedBook.id,
        chapter: c.chapter,
        translation: c.translation,
        verse,
        ...(c.endVerse && c.endVerse > verse ? { endVerse: c.endVerse } : {}),
      },
      { completed: finish ? currentSection : undefined }
    )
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
      data-mobile-view={hasStudyRow ? mobileView : undefined}
      onTouchStart={(event) => {
        swipeStart.current = null
        if (
          event.touches.length !== 1 ||
          !window.matchMedia('(max-width: 720px)').matches ||
          (event.target instanceof Element &&
            event.target.closest(
              '.study-tools-header, input, textarea, select, button, a, [contenteditable]'
            ))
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
        if (Math.abs(dx) <= 80 || Math.abs(dx) <= Math.abs(dy) * 2) return
        if (dx > 0 && viewingBible && start.x < window.innerWidth / 3) onOpenBooks()
        else if (notesOpen) setMobileView(dx < 0 ? 'notes' : 'bible')
      }}
      onTouchCancel={() => {
        swipeStart.current = null
      }}
    >
      {saveTarget && <ReadingDialog target={saveTarget} onClose={() => setSaveTarget(null)} />}
      {popup && popupTarget && (
        <SelectionActions key={picked ? 'numbers' : 'text'} popup={popup}>
          {picked && (
            <SelectedVerses
              picked={picked}
              close={closeSelection}
              fillRange={
                sparse
                  ? () =>
                      pickNumbers(
                        picked.selection.chapter,
                        picked.selection.chapter.verseNumbers.filter(
                          (n) => n >= picked.passage.start && n <= picked.passage.end
                        )
                      )
                  : undefined
              }
            />
          )}
          {!sparse && hasReferences && (
            <button
              type="button"
              aria-label="Analyze selected scripture"
              data-tooltip="Analysis"
              onClick={() => {
                openAnalysis(
                  popup.selection.chapter,
                  popup.selection.verse,
                  popup.selection.endVerse
                )
                closeSelection()
              }}
            >
              <ScanText size={19} aria-hidden="true" />
            </button>
          )}
          {!sparse && hasAtlas && (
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

          {!sparse && (
            <button
              type="button"
              aria-label="Annotate selected scripture"
              data-tooltip="Annotate"
              onClick={() => {
                startAnnotation(popup.selection)
                closeSelection()
              }}
            >
              <Highlighter size={19} aria-hidden="true" />
            </button>
          )}
          {hasWords && (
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

          {!sparse && hasWords && (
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

          {!sparse && (
            <>
              <button
                type="button"
                aria-label="Ask a question about selected scripture"
                data-tooltip="Ask a question"
                onClick={() => {
                  setQuestionDraft(popup.selection)
                  openNotebook(popup.selection.chapter, 'question')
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
            </>
          )}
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
          {!sparse && (
            <>
              <button
                type="button"
                aria-label="Save selected scripture for later"
                data-tooltip="Save for later"
                disabled={!ready}
                onClick={() => {
                  setSaveTarget(popupTarget)
                  closeSelection()
                }}
              >
                <Bookmark size={18} />
              </button>
              <QueueButton compact target={popupTarget} />
            </>
          )}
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
            {!hasStudyRow && chapterButton}
            <div className="study-reader-fields">
              <TranslationPicker
                value={c.translation}
                onChange={changeTranslation}
                esvEnabled={c.esvEnabled}
              />
              <label className="study-chapter-search">
                <span className="study-chapter-search__input">
                  <Search size={15} aria-hidden="true" />
                  <input
                    ref={searchInput}
                    type="search"
                    aria-label="Search chapter"
                    placeholder="Find in chapter…"
                    title="Find a word in this chapter"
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
              {hasWords && (
                <button
                  type="button"
                  className="strong-toggle"
                  aria-label={c.translation === 'kjv' ? 'Strong’s word study' : 'Word study'}
                  aria-pressed={wordStudy}
                  onMouseDown={(event) => {
                    if (popup) event.preventDefault()
                  }}
                  onClick={() => {
                    if (popup)
                      studyWords(popup.selection.chapter, popup.word, popup.selection.verse)
                    if (
                      !wordStudy &&
                      local &&
                      !offline &&
                      !downloaded?.includes('words') &&
                      (c.translation === 'kjv' || c.translation === 'bsb')
                    )
                      loadOnlineTools()
                    setWordStudy(!wordStudy)
                  }}
                >
                  {wordStudy ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    <Languages size={16} aria-hidden="true" />
                  )}
                  <span>Word study</span>
                </button>
              )}
              {history && history.verse > 1 && !continuous && !searchQuery && (
                <small
                  className="reading-remaining"
                  title="Estimated time to the end of this chapter"
                >
                  {readingTime(c, p.readingPace, history.verse)} left
                </small>
              )}
              <ParallelPicker
                primary={c.translation}
                value={parallel}
                options={bundles}
                onChange={(value) => {
                  if (!value) changeParallel(readerRef.current, 'close', () => setParallel(''))
                  else setParallel(value)
                }}
              />
              <button
                type="button"
                className="saved-trigger"
                title="Bookmarks and reading queue"
                aria-label="Bookmarks and reading queue"
                onClick={() => {
                  const { book, chapter, verse, end } = focus.current
                  const start =
                    p.mode === 'passage' ? currentSection[0] : (verse ?? latestVerse.current)
                  const last = p.mode === 'passage' ? currentSection.at(-1) : end
                  setSaveTarget({
                    book,
                    chapter,
                    translation: c.translation,
                    verse: start,
                    endVerse: last && last > start ? last : undefined,
                  })
                }}
              >
                <Bookmark size={17} />
              </button>
            </div>
          </div>
          {queued && <QueuedPassage chapter={c} />}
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
          {planChapter && (
            <div className="reading-plan-bar">
              <Link href={planOverview}>Chronological Bible</Link>
              <span>
                {planChapter.era} · {planIndex + 1} of {chronological.length.toLocaleString()}
              </span>
              <Link
                href={passageUrl(c.selectedBook.id, c.chapter, c.translation)}
                aria-label="Leave chronological order"
              >
                <X size={16} />
              </Link>
            </div>
          )}
          <header className="bible-reading__header">
            <div className="chapter-edition">
              <p className="tag">
                {c.selectedBook.testament} · {c.translation.toUpperCase()}
              </p>
              {hasWords && (
                <button
                  type="button"
                  aria-pressed={showGuide}
                  onClick={() => setGuideEnabled(!showGuide)}
                >
                  <Languages size={16} aria-hidden />
                  {c.selectedBook.testament === 'Old Testament' ? 'Hebrew' : 'Greek'} guide
                </button>
              )}
            </div>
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
              <span title={p.readingPace + ' words per minute'}>
                {' '}
                · About {readingTime(c, p.readingPace)} to read
              </span>
            </p>
          </header>
          <details
            className="bible-study-atlas"
            onToggle={(event) => {
              if (event.currentTarget.open && needsAtlas) loadOnlineTools()
            }}
          >
            <summary>
              People, places & dictionary
              {!needsAtlas && ` · ${formatNumber(studyEntries.length)} linked entries`}
            </summary>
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
            {...numberActions(c)}
            chapter={c}
            parallel={parallel}
            readerRef={readerRef}
            onAnalysis={hasReferences ? (verse) => openAnalysis(c, verse) : undefined}
            studyEntries={hasAtlas ? studyEntries : []}
            onEntitySelect={openEntity}
            selectedEntity={activeTab === 'explainer' && notesOpen ? entitySelection : null}
            showGuide={showGuide}
            wordStudy={wordStudy}
            onWordSelect={(word, verse) => studyWords(c, word, verse)}
            preferences={p}
            tags={data.tags}
            annotations={chapterAnnotations(c)}
            questions={chapterQuestions(c)}
            onQuestion={(id) => openQuestion(id, c)}
            onSelect={(verse, annotation) => selectVerse(c, verse, annotation)}
            section={p.mode === 'passage' && !searchQuery ? currentSection : undefined}
            searchQuery={searchQuery}
            onThread={activeTab === 'threads' ? (verse) => openThreads(c, verse) : undefined}
            activeThread={activeTab === 'threads' && notesOpen ? threadTarget : null}
            onInterlinear={
              activeTab === 'interlinear' ? (verse) => openInterlinear(c, verse) : undefined
            }
          />
          <div className="study-end-marker" aria-hidden="true" />
          {continuous && p.mode !== 'passage' && !searchQuery && (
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
                  <p className="parallel-notice">
                    About {readingTime(chapter, p.readingPace)} to read
                  </p>
                  <VerseText
                    {...numberActions(chapter)}
                    parallel={parallel}
                    readerRef={readerRef}
                    chapter={{ ...chapter, verse: -1 }}
                    onAnalysis={hasReferences ? (verse) => openAnalysis(chapter, verse) : undefined}
                    studyEntries={hasAtlas ? chapter.studyEntries : []}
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
                    showGuide={showGuide}
                    wordStudy={wordStudy}
                    onWordSelect={(word, verse) => studyWords(chapter, word, verse)}
                    preferences={p}
                    tags={data.tags}
                    annotations={chapterAnnotations(chapter)}
                    questions={chapterQuestions(chapter)}
                    onQuestion={(id) => openQuestion(id, chapter)}
                    onSelect={(verse, annotation) => selectVerse(chapter, verse, annotation)}
                  />
                  {chapter !== footer && (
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
                  )}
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
            {previousChapter ? (
              <Link
                href={
                  previousChapter.href +
                  (activeTab === 'threads' ? `&threads=${threadDirection}` : '')
                }
                aria-label={`Previous chapter: ${previousChapter.label}`}
              >
                <ArrowLeft size={16} />
                <span>
                  <small>Previous chapter</small>
                  {previousChapter.label}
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
                    book: footer.selectedBook.id,
                    chapter: footer.chapter,
                    translation: footer.translation,
                    verse:
                      footer === c
                        ? latestVerse.current
                        : (footerVisit?.verse ?? footer.verseNumbers[0]),
                  },
                  { completed: footer.verseNumbers }
                )
              }
            >
              <Check size={16} aria-hidden="true" />
              {chapterRead ? 'Read' : 'Mark as read'}
            </button>
            {nextChapter ? (
              <NextChapter
                key={nextChapter.href}
                chapter={footer}
                label={nextChapter.label}
                href={
                  nextChapter.href + (activeTab === 'threads' ? `&threads=${threadDirection}` : '')
                }
                disabled={!ready || saving || !!error}
              />
            ) : planChapter ? (
              <Link href={planOverview}>View plan</Link>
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
      <aside
        className="study-tools-pane"
        aria-label="Study pane"
        onClickCapture={(event) => {
          // Reveal a draft’s passage without navigating away from the unsaved editor.
          if (
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            event.shiftKey ||
            !(event.target instanceof Element)
          )
            return
          const link = event.target.closest<HTMLAnchorElement>(
            '.study-annotation a, .study-question-draft a, .sermon-insert a'
          )
          if (!link || link.pathname !== '/bible') return
          const params = new URLSearchParams(link.search)
          const verse = Number(params.get('verse'))
          const target = [c, ...extra].find(
            (chapter) =>
              chapter.selectedBook.id === params.get('book') &&
              chapter.chapter === Number(params.get('chapter'))
          )
          if (!target?.verseNumbers.includes(verse)) return
          event.preventDefault()
          event.stopPropagation()
          setChapterSearch('')
          if (p.mode === 'passage')
            setSectionIndex(
              Math.max(
                0,
                sections.findIndex((group) => group.includes(verse))
              )
            )
          returnToVerse.current = undefined
          setMobileView('bible')
          requestAnimationFrame(() => {
            const node = readerRef.current?.querySelector<HTMLElement>(
              `[data-reading-book="${target.selectedBook.id}"][data-reading-chapter="${target.chapter}"][data-reading-verse="${verse}"]`
            )
            node?.querySelector('button')?.focus({ preventScroll: true })
            node?.scrollIntoView({ block: node.querySelector('.word-guide') ? 'start' : 'center' })
          })
        }}
        data-collapsed={!notesOpen}
        hidden={visibleTabs.length === 0}
      >
        <div className="study-tools-header">
          {hasStudyRow && chapterButton}
          {hasStudyRow && notesOpen && (
            <div className="study-mobile-tabs">
              <button
                type="button"
                aria-pressed={viewingBible}
                onClick={() => setMobileView('bible')}
              >
                Bible
              </button>
            </div>
          )}
          <div
            className="study-tools-tabs"
            id="study-tools-tabs"
            inert={hasStudyRow && !notesOpen}
            role="tablist"
            aria-label="Study tools"
          >
            {visibleTabs.map(({ id, label, icon: Icon }, index) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`study-tool-${id}`}
                aria-label={label}
                data-tooltip={label}
                aria-selected={!viewingBible && activeTab === id}
                aria-controls={`study-tool-panel-${id}`}
                tabIndex={(viewingBible ? index === 0 : activeTab === id) ? 0 : -1}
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
            aria-controls={singlePane ? 'study-tools-tabs' : 'study-pane-content'}
            onClick={() => {
              if (notesOpen) closeTools()
              else setNotesOpen(true)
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
        <div
          id="study-pane-content"
          ref={contentRef}
          className="study-tools-content"
          aria-hidden={!showingTools}
          inert={!showingTools}
          hidden={!renderTools}
        >
          <section
            id="study-tool-panel-analysis"
            role="tabpanel"
            aria-labelledby="study-tool-analysis"
            hidden={activeTab !== 'analysis'}
            tabIndex={0}
          >
            {activeTab === 'analysis' && renderTools && (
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
            {activeTab === 'interlinear' && renderTools && (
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
            {activeTab === 'resources' && renderTools && (
              <ReaderResources
                onInterlinear={
                  hasWords
                    ? () => {
                        setTemporaryTab('interlinear')
                        openInterlinear(c, c.verse ?? c.verseNumbers[0])
                      }
                    : undefined
                }
                key={`${c.selectedBook.id}:${c.chapter}`}
                chapter={c}
              />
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
            <ReaderExplainer
              selection={entitySelection}
              onStudy={hasWords ? setWordSelection : undefined}
            />
          </section>
          <section
            id="study-tool-panel-threads"
            role="tabpanel"
            aria-labelledby="study-tool-threads"
            hidden={activeTab !== 'threads'}
            tabIndex={0}
          >
            {activeTab === 'threads' && renderTools && (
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
            <Notebook
              chapter={{
                book: notebookChapter.selectedBook.id,
                chapter: notebookChapter.chapter,
                translation: c.translation,
              }}
              draft={questionPassage}
              selected={notebookSelection}
              visible={activeTab === 'qa' && renderTools}
              onSelect={(href) => {
                setNotebookSelection(href)
                setComposer(null)
              }}
              onCloseDraft={() => {
                setQuestionDraft(null)
                setComposer(null)
              }}
              reader={{
                composer,
                compose,
                annotationText,
                passage:
                  composer === 'question'
                    ? questionPassage
                    : composer === 'annotation'
                      ? selectedPassage(selection)
                      : null,
                editAnnotation: (annotation) => {
                  const chapter = [c, ...extra].find(
                    (item) =>
                      item.selectedBook.id === annotation.book &&
                      item.chapter === annotation.chapter &&
                      item.translation === annotation.translation
                  )
                  if (!chapter) return false
                  selectVerse(chapter, annotation.start, annotation)
                  return true
                },
                editor: selection && (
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
                    queueVerse={selection.queueVerse}
                    focusOnOpen={selection.focusOnOpen}
                    onRangeChange={(verse, endVerse) =>
                      setSelection({
                        ...selection,
                        verse,
                        endVerse,
                        quote: undefined,
                        queueVerse: undefined,
                      })
                    }
                    annotation={selection.annotation}
                    draft={{ text: annotationText, onChange: setAnnotationText }}
                    onClose={() => {
                      closeSelection()
                      setAnnotationText('')
                      setSelection(null)
                      setComposer(null)
                    }}
                  />
                ),
              }}
            />
          </section>
        </div>
      </aside>
    </div>
  )
}
