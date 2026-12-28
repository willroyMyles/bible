import { workspaceKey } from '~/lib/workspace'
import { formatNumber } from '../../shared/format_number.js'
import { useEffect, useRef, useState } from 'react'
import {
  gradeQuiz,
  parseQuizProgress,
  type QuizProgress,
  type StudyQuiz,
} from '../../shared/study_quiz.js'

export default function StudyQuizPlayer({
  quiz,
  lessonSlug,
}: {
  quiz: StudyQuiz
  lessonSlug: string
}) {
  const key = `bible-study-quiz-v1:${lessonSlug}`
  const [progress, setProgress] = useState<QuizProgress>(() => parseQuizProgress(null, quiz))
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [validation, setValidation] = useState('')
  const result = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    function load() {
      try {
        setProgress(parseQuizProgress(localStorage.getItem(workspaceKey(key)), quiz))
        setReady(true)
        setError('')
      } catch {
        setReady(false)
        setError(
          'Saved quiz answers could not be read. Enable browser storage and reload to try again. Your existing answers have not been replaced.'
        )
      }
    }
    load()
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) load()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key, quiz])
  function save(next: QuizProgress) {
    try {
      localStorage.setItem(workspaceKey(key), JSON.stringify(next))
      setProgress(next)
      setError('')
      return true
    } catch {
      setError('Your quiz answers could not be saved. Free browser storage and try again.')
      return false
    }
  }
  const score = gradeQuiz(quiz, progress.answers)
  const best = progress.attempts.reduce(
    (max, attempt) => Math.max(max, gradeQuiz(quiz, attempt.answers).correct),
    0
  )
  return (
    <section className="study-quiz" aria-label="Lesson quiz">
      <header>
        <h3>{quiz.source === 'practice' ? 'Practice quiz' : 'Lesson quiz'}</h3>
        <p>
          {quiz.source === 'practice'
            ? 'Practice questions based on the lesson. These are not BibleTalk’s official quiz questions.'
            : 'Quiz questions from BibleTalk.tv.'}{' '}
          Choose one answer for each question.
        </p>
        <p>Answers and results are saved in this browser.</p>
      </header>
      {error && (
        <p className="plan-notice" role="alert">
          {error}
        </p>
      )}
      {progress.attempts.length > 0 && (
        <p className="study-quiz-history">
          {formatNumber(progress.attempts.length)} saved{' '}
          {progress.attempts.length === 1 ? 'attempt' : 'attempts'} · Best score: {best}/
          {score.total}
        </p>
      )}
      {progress.submitted && (
        <div className="study-quiz-result" ref={result} tabIndex={-1} role="status">
          <h4>
            Quiz result: {score.correct} of {score.total} correct
          </h4>
          <p>
            {score.correct === score.total
              ? 'Well done. You answered every question correctly.'
              : 'Review the answers below, then try again when you’re ready.'}
          </p>
        </div>
      )}
      <form
        ref={form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!ready || progress.submitted) return
          if (score.answered !== score.total) {
            setValidation('Answer every question before checking your answers.')
            const missing = quiz.questions.findIndex((question) => !progress.answers[question.id])
            form.current?.querySelectorAll('fieldset')[missing]?.querySelector('input')?.focus()
            return
          }
          const next = {
            ...progress,
            submitted: true,
            attempts: [
              ...progress.attempts,
              { answers: { ...progress.answers }, submittedAt: new Date().toISOString() },
            ].slice(-20),
          }
          if (save(next)) {
            setValidation('')
            requestAnimationFrame(() => result.current?.focus())
          }
        }}
      >
        {validation && (
          <p role="alert" className="plan-notice">
            {validation}
          </p>
        )}
        {quiz.questions.map((question, index) => {
          const correct = progress.answers[question.id] === question.correctOptionId
          return (
            <fieldset
              key={question.id}
              disabled={!ready || progress.submitted}
              className="study-quiz-question"
            >
              <legend>
                <span>{index + 1}.</span> {question.prompt}
              </legend>
              {question.options.map((option) => (
                <label key={option.id} className="study-quiz-option">
                  <input
                    type="radio"
                    name={`question-${question.id}`}
                    value={option.id}
                    checked={progress.answers[question.id] === option.id}
                    onChange={() => {
                      save({
                        ...progress,
                        answers: { ...progress.answers, [question.id]: option.id },
                      })
                      setValidation('')
                    }}
                  />
                  <span>{option.text}</span>
                </label>
              ))}
              {progress.submitted && (
                <div className="study-quiz-feedback">
                  <strong>{correct ? 'Correct.' : 'Incorrect.'}</strong>
                  {!correct && (
                    <p>
                      Correct answer:{' '}
                      {
                        question.options.find((option) => option.id === question.correctOptionId)
                          ?.text
                      }
                    </p>
                  )}
                  {question.explanation && <p>{question.explanation}</p>}
                </div>
              )}
            </fieldset>
          )
        })}
        {!progress.submitted && (
          <div className="study-quiz-actions">
            <button type="submit" className="btn btn--primary" disabled={!ready}>
              Check answers
            </button>
            <span>
              {score.answered} of {score.total} answered
            </span>
          </div>
        )}
      </form>
      {progress.submitted && (
        <button
          className="btn btn--secondary"
          onClick={() => {
            if (save({ ...progress, answers: {}, submitted: false }))
              requestAnimationFrame(() => form.current?.querySelector('input')?.focus())
          }}
        >
          Retake quiz
        </button>
      )}
    </section>
  )
}
