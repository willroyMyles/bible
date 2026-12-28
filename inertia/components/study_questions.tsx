import { NotebookVerse } from './link_passage'
import AddToChain from '~/components/link_dialog'
import { noteHref } from '~/lib/notebook'
import { formatNumber } from '../../shared/format_number.js'
import { questionSource } from '~/lib/notebook'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { TagPicker, resolveTags, type TagSelection } from './study_tags'
import { HighlightPicker } from './study_annotation'
import { ChevronDown } from 'lucide-react'
import { newStudyId, updateStudy, withReadVerses } from '~/hooks/use_study'
import {
  highlightColors,
  type Highlight,
  passageLabel,
  passageUrl,
  type NotebookSource,
  type SelectedPassage,
  type StudyQuestion,
  type StudyData,
} from '../../shared/reader_study.js'

export function QuestionCard({
  question: q,
  availableTags,
  open,
  onOpen,
  onNavigate,
}: {
  availableTags: StudyData['tags']
  question: StudyQuestion
  open: boolean
  onOpen: () => void
  onNavigate?: () => void
}) {
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { title, href } = questionSource(q)
  const bodyId = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open) toggle.current?.scrollIntoView({ block: 'nearest' })
  }, [open])
  async function highlight(color: Highlight | '') {
    if (busy || color === (q.color ?? '')) return
    setBusy(true)
    const updatedAt = new Date().toISOString()
    const saved = await updateStudy((data) => ({
      ...data,
      questions: data.questions.map((question) =>
        question.id === q.id ? { ...question, color, updatedAt } : question
      ),
    }))
    setError(saved ? '' : 'Highlight could not be saved. Please try again.')
    setBusy(false)
  }
  async function saveTags(selection: TagSelection) {
    if (busy) return
    setBusy(true)
    const updatedAt = new Date().toISOString()
    const saved = await updateStudy((data) => {
      const { allTags, tags } = resolveTags(data.tags, selection)
      return {
        ...data,
        tags: allTags,
        questions: data.questions.map((question) =>
          question.id === q.id ? { ...question, tags, updatedAt } : question
        ),
      }
    })
    setError(saved ? '' : 'Tags could not be saved. Please try again.')
    setBusy(false)
  }
  async function addAnswer() {
    if (!answer.trim() || busy) return
    setBusy(true)
    const entry = {
      id: newStudyId(),
      text: answer.trim(),
      updatedAt: new Date().toISOString(),
    }
    const saved = await updateStudy((data) => ({
      ...data,
      questions: data.questions.map((question) =>
        question.id === q.id
          ? { ...question, answers: [...question.answers, entry], updatedAt: entry.updatedAt }
          : question
      ),
    }))
    setBusy(false)
    if (saved) setAnswer('')
    setError(saved ? '' : 'Answer could not be saved. Please try again.')
  }
  return (
    <article className="study-question-card">
      <div className="study-question-reference question-source">
        Question ·{' '}
        {href === '/study-notes' ? (
          new Date(q.updatedAt).toLocaleDateString()
        ) : (
          <Link className="il notebook-source" href={href} onClick={onNavigate}>
            {title}
            {'book' in q && ' · ' + q.translation.toUpperCase()}
          </Link>
        )}
      </div>
      <button
        type="button"
        ref={toggle}
        className="study-question-toggle"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={onOpen}
      >
        <span>
          <span className="study-question-title">
            {q.color ? (
              <mark style={{ backgroundColor: highlightColors[q.color] + '59' }}>{q.question}</mark>
            ) : (
              q.question
            )}
          </span>

          <span className="study-question-reference">
            {q.tags?.length ? q.tags.map((tag) => '#' + tag).join(' ') + ' · ' : ''}
            {formatNumber(q.answers.length)} {q.answers.length === 1 ? 'answer' : 'answers'}
          </span>
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {!open && href.startsWith('/bible?') && (
        <Link className="notebook-passage" href={href} onClick={onNavigate}>
          <NotebookVerse href={href} quote={'book' in q ? q.quote : undefined} />
        </Link>
      )}
      <div id={bodyId} className="study-question-body" hidden={!open}>
        {open && (
          <>
            {'book' in q && (
              <Link href={href} className="notebook-passage" onClick={onNavigate}>
                <blockquote className="study-annotation-quote">{q.quote}</blockquote>
              </Link>
            )}
            <AddToChain
              target={{ kind: 'Notebook', href: noteHref('question', q.id) }}
              onNavigate={onNavigate}
            />
            <HighlightPicker color={q.color ?? ''} onChange={highlight} />
            <TagPicker
              available={availableTags}
              value={{ tags: q.tags ?? [], newTags: [] }}
              onChange={saveTags}
              disabled={busy}
            />
            {q.answers.length ? (
              <ol className="study-question-answers" aria-label="Answers">
                {q.answers.map((a, index) => (
                  <li key={a.id}>
                    <span className="study-question-reference">Answer {index + 1}</span>
                    <p>{a.text}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="study-status">No answers yet. Add your first reflection below.</p>
            )}
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void addAnswer()
              }}
            >
              <label>
                Add an answer
                <textarea
                  aria-label="Add an answer"
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="Write an answer or reflection…"
                  rows={4}
                  maxLength={100000}
                  disabled={busy}
                />
              </label>
              <button type="submit" className="study-primary" disabled={busy || !answer.trim()}>
                {busy ? 'Saving…' : 'Save answer'}
              </button>
              {error && <p role="alert">{error}</p>}
            </form>
          </>
        )}
      </div>
    </article>
  )
}

export function QuestionComposer({
  question,
  setQuestion,
  draft,
  availableTags,
  source,
  onSave,
  onCancel,
}: {
  question: string
  setQuestion: (text: string) => void
  draft?: SelectedPassage | null
  availableTags: StudyData['tags']
  source: NotebookSource
  onSave: (id: string) => void
  onCancel: () => void
}) {
  const [selection, setSelection] = useState<TagSelection>({ tags: [], newTags: [] })
  const [color, setColor] = useState<Highlight | ''>('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    input.current?.focus()
  }, [draft])
  async function saveQuestion() {
    if (!question.trim() || busy) return
    setBusy(true)
    const { numbers, ...passage } = draft ?? { source, numbers: [] }
    const entry: StudyQuestion = {
      ...passage,
      id: newStudyId(),
      question: question.trim(),
      color,
      answers: [],
      updatedAt: new Date().toISOString(),
    }
    const saved = await updateStudy((data) => {
      const { allTags, tags } = resolveTags(data.tags, selection)
      return {
        ...(draft ? withReadVerses(data, draft, numbers) : data),
        tags: allTags,
        questions: [{ ...entry, tags }, ...data.questions],
      }
    })
    setBusy(false)
    setError(saved ? '' : 'Question could not be saved. Please try again.')
    if (saved) onSave(entry.id)
  }
  return (
    <form
      className="study-question-draft"
      aria-label="New question"
      onSubmit={(event) => {
        event.preventDefault()
        void saveQuestion()
      }}
    >
      {draft ? (
        <Link
          className="notebook-passage"
          href={passageUrl(draft.book, draft.chapter, draft.translation, draft.start, draft.end)}
        >
          <p className="study-question-reference">
            {passageLabel(draft.book, draft.chapter, draft.start, draft.end)} ·{' '}
            {draft.translation.toUpperCase()}
          </p>
          <blockquote className="study-annotation-quote" aria-label="Question passage">
            {draft.quote}
          </blockquote>
        </Link>
      ) : source.href.startsWith('/bible?') ? (
        <Link className="il" href={source.href}>
          {source.title}
        </Link>
      ) : (
        <p className="study-question-reference">{source.title}</p>
      )}
      <label>
        Your question
        <textarea
          aria-label="Your question"
          ref={input}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="What would you like to understand?"
          rows={4}
          maxLength={100000}
          disabled={busy}
        />
      </label>
      <HighlightPicker color={color} onChange={setColor} />
      <TagPicker
        available={availableTags}
        value={selection}
        onChange={setSelection}
        disabled={busy}
      />
      <div className="study-actions">
        <button type="submit" className="study-primary" disabled={busy || !question.trim()}>
          {busy ? 'Saving…' : 'Save question'}
        </button>
        <button type="button" disabled={busy} onClick={onCancel}>
          Cancel question
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
