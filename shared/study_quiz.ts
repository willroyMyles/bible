export type StudyQuiz = {
  version: string
  source: 'bibletalk' | 'practice'
  questions: {
    id: string
    prompt: string
    options: { id: string; text: string }[]
    correctOptionId: string
    explanation: string
  }[]
}
export type QuizAttempt = { answers: Record<string, string>; submittedAt: string }
export type QuizProgress = {
  version: string
  answers: Record<string, string>
  attempts: QuizAttempt[]
  submitted: boolean
}

export function gradeQuiz(quiz: StudyQuiz, answers: Record<string, string>) {
  let correct = 0
  let answered = 0
  for (const question of quiz.questions) {
    const answer = answers[question.id]
    if (question.options.some((option) => option.id === answer)) answered++
    if (answer === question.correctOptionId) correct++
  }
  return { correct, answered, total: quiz.questions.length }
}

export function parseQuizProgress(raw: string | null, quiz: StudyQuiz): QuizProgress {
  const empty: QuizProgress = { version: quiz.version, answers: {}, attempts: [], submitted: false }
  if (!raw) return empty
  const data: unknown = JSON.parse(raw)
  if (!data || typeof data !== 'object' || Array.isArray(data))
    throw new Error('Invalid quiz progress')
  const value = data as QuizProgress
  if (value.version !== quiz.version) return empty
  function answers(input: unknown): Record<string, string> {
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw new Error('Invalid answers')
    return Object.fromEntries(
      quiz.questions.flatMap((question) => {
        const answer = (input as Record<string, unknown>)[question.id]
        return question.options.some((option) => option.id === answer)
          ? [[question.id, answer as string]]
          : []
      })
    )
  }
  if (!Array.isArray(value.attempts) || typeof value.submitted !== 'boolean')
    throw new Error('Invalid quiz progress')
  const draft = answers(value.answers)
  const attempts = value.attempts.slice(-20).map((attempt) => {
    if (
      !attempt ||
      typeof attempt.submittedAt !== 'string' ||
      !Number.isFinite(Date.parse(attempt.submittedAt))
    )
      throw new Error('Invalid quiz attempt')
    const selected = answers(attempt.answers)
    if (gradeQuiz(quiz, selected).answered !== quiz.questions.length)
      throw new Error('Incomplete quiz attempt')
    return { answers: selected, submittedAt: attempt.submittedAt }
  })
  if (value.submitted && gradeQuiz(quiz, draft).answered !== quiz.questions.length)
    throw new Error('Incomplete quiz submission')
  return { version: quiz.version, answers: draft, attempts, submitted: value.submitted }
}
