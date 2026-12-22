import { useLocalSearchActivity } from '~/hooks/use_activity'
import { useEffect, useRef, useState } from 'react'
import { Link } from '@adonisjs/inertia/react'
import { ChevronDown, MessageCircleQuestion } from 'lucide-react'
import { updateStudy, withReadVerses } from '~/hooks/use_study'
import {
  passageLabel,
  passageUrl,
  type SelectedPassage,
  type StudyQuestion,
} from '../../shared/reader_study.js'

function QuestionCard({
  question: q,
  open,
  onOpen,
}: {
  question: StudyQuestion
  open: boolean
  onOpen: () => void
}) {
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const label = passageLabel(q.book, q.chapter, q.start, q.end)
  async function addAnswer() {
    if (!answer.trim() || busy) return
    setBusy(true)
    const entry = {
      id: crypto.randomUUID(),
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
      <button
        type="button"
        className="study-question-toggle"
        aria-expanded={open}
        aria-controls={`question-${q.id}`}
        onClick={onOpen}
      >
        <span>
          <span className="study-question-reference">
            {label} · {q.translation.toUpperCase()}
          </span>
          <span className="study-question-title">{q.question}</span>
          <span className="study-question-reference">
            {q.answers.length} {q.answers.length === 1 ? 'answer' : 'answers'}
          </span>
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id={`question-${q.id}`} className="study-question-body" hidden={!open}>
        <blockquote className="study-annotation-quote">{q.quote}</blockquote>
        <Link href={passageUrl(q.book, q.chapter, q.translation, q.start, q.end)} className="il">
          Read {label}
        </Link>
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
      </div>
    </article>
  )
}

export default function StudyQuestions({
  questions,
  draft,
  ready,
  activeId,
  visible,
  chapterLabel,
  onActive,
  onCloseDraft,
}: {
  questions: StudyQuestion[]
  draft: SelectedPassage | null
  ready: boolean
  activeId: string
  visible: boolean
  chapterLabel?: string
  onActive: (id: string) => void
  onCloseDraft: () => void
}) {
  const [question, setQuestion] = useState('')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (draft) input.current?.focus()
  }, [draft])
  useEffect(() => {
    if (activeId && visible)
      document.getElementById(`question-${activeId}`)?.scrollIntoView({ block: 'nearest' })
  }, [activeId, visible])
  // A scripture marker must reveal its question even when a search is active.
  const filtered = questions.filter(
    (q) =>
      q.id === activeId ||
      `${q.question} ${q.quote} ${passageLabel(q.book, q.chapter, q.start, q.end)} ${q.answers.map((a) => a.text).join(' ')}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  useLocalSearchActivity(query, filtered.length, 'local', ready && visible)
  async function saveQuestion() {
    if (!draft || !question.trim() || busy) return
    setBusy(true)
    const { numbers, ...passage } = draft
    const entry: StudyQuestion = {
      ...passage,
      id: crypto.randomUUID(),
      question: question.trim(),
      answers: [],
      updatedAt: new Date().toISOString(),
    }
    const saved = await updateStudy((data) => ({
      ...withReadVerses(data, entry, numbers),
      questions: [entry, ...data.questions],
    }))
    setBusy(false)
    setError(saved ? '' : 'Question could not be saved. Please try again.')
    if (saved) {
      setQuestion('')
      onCloseDraft()
      onActive(entry.id)
    }
  }
  return (
    <div className="study-questions">
      <div className="study-panel-heading">
        <h2>Q&A</h2>
        <span className="study-status">
          {questions.length} {questions.length === 1 ? 'question' : 'questions'}
        </span>
      </div>
      <p className="study-status">
        {chapterLabel
          ? `Your questions from ${chapterLabel}, saved in this browser.`
          : 'Your questions from every passage, saved in this browser.'}
      </p>
      {draft && (
        <form
          className="study-question-draft"
          aria-label="New question"
          onSubmit={(event) => {
            event.preventDefault()
            void saveQuestion()
          }}
        >
          <p className="study-question-reference">
            {passageLabel(draft.book, draft.chapter, draft.start, draft.end)} ·{' '}
            {draft.translation.toUpperCase()}
          </p>
          <blockquote className="study-annotation-quote" aria-label="Question passage">
            {draft.quote}
          </blockquote>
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
          <div className="study-actions">
            <button
              type="submit"
              className="study-primary"
              disabled={!ready || busy || !question.trim()}
            >
              {busy ? 'Saving…' : 'Save question'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onCloseDraft()
                setQuestion('')
                setError('')
              }}
            >
              Cancel question
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
      {!!questions.length && (
        <label>
          Search Q&A
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              onActive('')
            }}
            placeholder="Question, answer, or scripture…"
          />
        </label>
      )}
      {!questions.length && !draft && (
        <div className="study-tools-empty">
          <MessageCircleQuestion size={28} aria-hidden="true" />
          <h3>Start with a question</h3>
          <p>
            Highlight scripture, then choose Q&A to ask a question. Return here to add as many
            answers as you need.
          </p>
        </div>
      )}
      {!!questions.length && !filtered.length && (
        <p className="study-empty">No questions match your search.</p>
      )}
      {filtered.map((q) => (
        <QuestionCard
          key={q.id}
          question={q}
          open={activeId === q.id}
          onOpen={() => onActive(activeId === q.id ? '' : q.id)}
        />
      ))}
    </div>
  )
}
