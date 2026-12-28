import { planOverview } from '../../shared/reading_plan.js'
import { useOffline } from '~/hooks/use_offline'
import ScriptureLinks from '~/components/scripture_links'
import { Link } from '@adonisjs/inertia/react'
import { useStudy, updateStudy } from '~/hooks/use_study'
import { noteHref } from '~/lib/notebook'
import { router, usePage } from '@inertiajs/react'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Circle, ListChecks, Play } from 'lucide-react'
import AppLayout from '~/layouts/app'
import Page from '~/components/page'
import { usePlanProgress } from '~/hooks/use_plan_progress'
import type { PlanScope, PlanSummary, StudyPlan, StudyLesson } from '../../shared/study_plans'
import { useLessonPosition } from '~/hooks/use_lesson_position'
import '~/css/study_plans.css'

type Props = {
  references: string[]
  plans: PlanSummary[]
  scopes?: Record<string, PlanScope>
  plan: StudyPlan | null
  lesson: StudyLesson | null
  error: string | null
}
const planHref = (slug: string) => `/study-plans/${encodeURIComponent(slug)}`
const lessonHref = (plan: string, lesson: string) =>
  `${planHref(plan)}/${encodeURIComponent(lesson)}`
const lessonCount = (count: number) => `${count} ${count === 1 ? 'lesson' : 'lessons'}`
const descriptions: Record<string, string> = {
  'basic': 'Begin with the foundations of faith and build your understanding of the Bible.',
  'intermediate': 'Continue your study with a closer look at Scripture and Christian living.',
  'advanced': 'Deepen your understanding through more extensive Bible study.',
  'instructor-1': 'Develop your understanding as you prepare to share and teach.',
  'instructor-2': 'Continue growing in biblical knowledge and teaching preparation.',
  'master': 'Explore the most extensive level of the BibleTalk study pathway.',
}

function LessonContent({ lesson, references }: { lesson: StudyLesson; references: string[] }) {
  const { url } = usePage()
  const { data, ready, saving, error } = useStudy()
  async function answer(question: string, index: number) {
    const source = {
      title: lesson.title.slice(0, 300),
      href: url.split('#')[0] + '#question-' + index,
    }
    const existing = data.notebook.find((n) => n.source.href === source.href)
    if (existing) {
      router.visit(noteHref('note', existing.id))
      return
    }
    const saved = data.questions.find((q) => !('book' in q) && q.source.href === source.href)
    const id = saved?.id ?? crypto.randomUUID()
    if (
      saved ||
      (await updateStudy((d) => ({
        ...d,
        questions: [
          {
            id,
            source,
            question: question.trim(),
            answers: [],
            updatedAt: new Date().toISOString(),
          },
          ...d.questions,
        ],
      })))
    )
      router.visit(noteHref('question', id))
  }
  const offline = useOffline()
  const { mode, setMode, transcript } = useLessonPosition(lesson.slug, offline)
  const [videoFailed, setVideoFailed] = useState(false)
  return (
    <>
      {offline ? (
        <p className="plan-notice">
          Saved lesson text and questions. Reconnect for video and audio.
        </p>
      ) : (
        <div className="plan-lesson-modes" role="group" aria-label="Lesson format">
          {(['watch', 'read', 'listen'] as const).map((value) => (
            <button
              key={value}
              className="btn btn--secondary"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
            >
              {value === 'watch' ? 'Watch' : value === 'read' ? 'Read lesson' : 'Listen'}
            </button>
          ))}
        </div>
      )}
      {mode === 'watch' && (
        <div className="plan-media">
          {lesson.videoUrl && !videoFailed ? (
            <video
              controls
              playsInline
              preload="none"
              aria-label={`${lesson.title} video`}
              onError={() => setVideoFailed(true)}
              src={lesson.videoUrl}
            />
          ) : lesson.youtubeId ? (
            <iframe
              title={`${lesson.title} video`}
              src={`https://www.youtube-nocookie.com/embed/${lesson.youtubeId}?rel=0`}
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            <p>Video is not available for this lesson. Try the reading or audio version.</p>
          )}
          {lesson.videoUrl && lesson.youtubeId && !videoFailed && (
            <button className="il" onClick={() => setVideoFailed(true)}>
              Video not playing? Try the embedded player
            </button>
          )}
        </div>
      )}
      {mode === 'listen' &&
        (lesson.audioUrl ? (
          <audio
            className="plan-audio"
            controls
            preload="none"
            src={lesson.audioUrl}
            aria-label={`${lesson.title} audio`}
          />
        ) : (
          <p className="plan-notice">
            Audio is not available for this lesson. Try Watch or Read lesson.
          </p>
        ))}
      {mode === 'read' && (
        <div className="plan-transcript" ref={transcript}>
          {lesson.paragraphs.length ? (
            lesson.paragraphs.map((paragraph, index) => (
              <p key={index}>
                <ScriptureLinks text={paragraph} valid={references} />
              </p>
            ))
          ) : (
            <div className="plan-notice">
              <p>
                {lesson.textError
                  ? 'The lesson text could not be loaded.'
                  : 'A reading version is not available for this lesson.'}
              </p>
              {lesson.textError && (
                <button className="btn btn--secondary" onClick={() => router.reload()}>
                  Retry lesson text
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {lesson.questions.length > 0 && (
        <section className="plan-questions" aria-label="Discussion questions">
          <h3>Reflect & discuss</h3>
          {error && <p role="alert">{error}</p>}
          <ol>
            {lesson.questions.map((question, index) => (
              <li key={index} id={'question-' + index}>
                <ScriptureLinks text={question} valid={references} />{' '}
                <button
                  className="il"
                  disabled={!ready || saving}
                  onClick={() => void answer(question, index)}
                >
                  Answer in notebook
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  )
}

export default function StudyPlans({ plans, scopes, plan, lesson, error, references }: Props) {
  const progress = usePlanProgress()
  const { visit, ready } = progress
  const lessons = plan?.series.flatMap((series) => series.lessons) ?? []
  const completed = progress.data[plan?.slug ?? '']?.completed ?? []
  const completedCount = lessons.filter((item) => completed.includes(item.slug)).length
  const currentIndex = lessons.findIndex((item) => item.slug === lesson?.slug)
  const lastLesson = progress.data[plan?.slug ?? '']?.lastLesson
  const resume =
    lessons.find(
      (item) => item.slug === (lesson?.slug ?? lastLesson) && !completed.includes(item.slug)
    ) ??
    lessons.find((item) => !completed.includes(item.slug)) ??
    lessons[0]
  const allComplete = lessons.length > 0 && completedCount === lessons.length
  const resumeSlug = allComplete ? undefined : resume?.slug
  const resumeTitle = allComplete ? undefined : resume?.title
  const planSlug = plan?.slug
  const lessonSlug = lesson?.slug
  // Visiting a lesson remembers a place; only the explicit completion button marks it done.
  useEffect(() => {
    if (ready && planSlug && lessonSlug) visit(planSlug, lessonSlug, resumeSlug, resumeTitle)
  }, [planSlug, lessonSlug, ready, visit, resumeSlug, resumeTitle])

  return (
    <Page
      title="Study Plan"
      description="Make room for a deeper understanding. Study at your own pace, one lesson at a time."
    >
      {!plan && (
        <Link className="chronological-link" href={planOverview}>
          <div>
            <h2>Chronological Bible</h2>
            <p>Follow all 1,189 chapters by era, at your own pace.</p>
          </div>
          <ArrowRight size={20} />
        </Link>
      )}
      {progress.error && (
        <p className="plan-notice" role="alert">
          {progress.error}
        </p>
      )}
      {error && (
        <div className="plan-notice" role="alert">
          <p>{error}</p>
          <button className="btn btn--secondary" onClick={() => router.reload()}>
            Try again
          </button>{' '}
          <Link className="il" href="/study-plans">
            All plans
          </Link>
        </div>
      )}
      {!plan && !error && (
        <>
          <div className="plan-catalog-heading">
            <span className="tag">A guided path through Scripture</span>
            <p>
              Choose a starting point. Your place and completed lessons are saved in this browser.
            </p>
          </div>
          <div className="plan-catalog">
            {plans.map((item) => {
              const saved = progress.data[item.slug]
              const scope = scopes?.[item.slug]
              return (
                <article className="plan-card" key={item.slug}>
                  <span className="plan-level">{String(item.level).padStart(2, '0')}</span>
                  <div>
                    <h2>
                      <Link href={planHref(item.slug)}>{item.title}</Link>
                    </h2>
                    <p>
                      {descriptions[item.slug] ??
                        'Follow an ordered collection of Bible studies from BibleTalk.tv.'}
                    </p>
                    <div className="plan-scope">
                      {scope ? (
                        <>
                          <strong>
                            {scope.seriesCount} series · {lessonCount(scope.lessonCount)}
                          </strong>
                          {scope.firstSeries && (
                            <span>
                              Start with {scope.firstSeries.title} (
                              {lessonCount(scope.firstSeries.lessonCount)})
                            </span>
                          )}
                        </>
                      ) : scopes ? (
                        'Lesson count unavailable'
                      ) : (
                        'Loading lesson counts…'
                      )}
                    </div>
                    <Link className="btn btn--secondary" href={planHref(item.slug)}>
                      {saved?.lastLesson ? 'Continue plan' : 'Explore plan'}
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                  {saved?.completed.length ? (
                    <span className="plan-saved">
                      <Check size={13} /> {saved.completed.length} lessons marked complete
                    </span>
                  ) : null}
                </article>
              )
            })}
          </div>
          {!plans.length && (
            <p className="plan-notice">
              No study plans are available right now. Please try again later.
            </p>
          )}
        </>
      )}
      {plan && (
        <>
          <Link className="plan-back il" href="/study-plans">
            <ArrowLeft size={14} /> All study plans
          </Link>
          <section className="plan-overview" aria-label="Plan progress">
            <div>
              <span className="tag">
                Level {plan.level} · {plan.series.length} series · {lessons.length} lessons
              </span>
              <h2>{plan.title}</h2>
              <p>
                {allComplete
                  ? 'Plan complete. You can revisit any lesson below.'
                  : 'Follow the lessons in order, or choose a study to begin.'}
              </p>
            </div>
            <div className="plan-progress">
              <span aria-live="polite">
                {completedCount} of {lessons.length} lessons complete
              </span>
              <progress
                value={completedCount}
                max={lessons.length || 1}
                aria-label="Completed lessons"
              />
              {resume && !lesson && (
                <Link className="btn btn--primary" href={lessonHref(plan.slug, resume.slug)}>
                  <Play size={14} />
                  {allComplete
                    ? 'Review plan'
                    : lastLesson || completedCount
                      ? 'Continue studying'
                      : 'Start studying'}
                </Link>
              )}
            </div>
          </section>
          <div className={`plan-workspace${lesson ? ' plan-workspace--lesson' : ''}`}>
            <nav className="plan-outline" aria-label="Plan lessons">
              <h3>
                <ListChecks size={17} /> Your study path
              </h3>
              {plan.series.map((series, index) => (
                <details
                  key={series.slug}
                  open={!lesson || series.lessons.some((item) => item.slug === lesson.slug)}
                >
                  <summary>
                    <span>
                      {index + 1}. {series.title}
                    </span>
                    <span>
                      {series.lessons.filter((item) => completed.includes(item.slug)).length}/
                      {series.lessons.length}
                    </span>
                  </summary>
                  {!lesson && series.excerpt && (
                    <p className="plan-series-description">{series.excerpt}</p>
                  )}
                  <ol>
                    {series.lessons.map((item) => (
                      <li key={item.slug}>
                        <Link
                          href={lessonHref(plan.slug, item.slug)}
                          aria-current={lesson?.slug === item.slug ? 'page' : undefined}
                        >
                          {completed.includes(item.slug) ? (
                            <Check size={15} aria-label="Completed" />
                          ) : (
                            <Circle size={13} aria-hidden="true" />
                          )}
                          <span>{item.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
            </nav>
            {lesson && (
              <article className="plan-lesson" key={lesson.slug}>
                <header>
                  <span className="tag">
                    Lesson {currentIndex + 1} of {lessons.length}
                  </span>
                  <h2>{lesson.title}</h2>
                  <p className="plan-byline">
                    <ScriptureLinks
                      valid={references}
                      text={[lesson.teacher, lesson.duration, lesson.scripture]
                        .filter(Boolean)
                        .join(' · ')}
                    />
                  </p>
                  <p>{lesson.excerpt}</p>
                </header>
                <LessonContent lesson={lesson} references={references} />
                <div className="plan-lesson-actions">
                  <button
                    disabled={!progress.ready}
                    className={
                      completed.includes(lesson.slug) ? 'btn btn--secondary' : 'btn btn--primary'
                    }
                    aria-pressed={completed.includes(lesson.slug)}
                    onClick={() => progress.toggle(plan.slug, lesson.slug)}
                  >
                    <Check size={16} />
                    {completed.includes(lesson.slug)
                      ? 'Completed — mark incomplete'
                      : 'Mark lesson complete'}
                  </button>
                  <span aria-live="polite">{allComplete ? 'You’ve completed this plan.' : ''}</span>
                </div>
                <nav className="plan-pagination" aria-label="Lesson navigation">
                  {currentIndex > 0 ? (
                    <Link
                      className="btn btn--secondary"
                      href={lessonHref(plan.slug, lessons[currentIndex - 1].slug)}
                    >
                      <ArrowLeft size={14} />
                      Previous lesson
                    </Link>
                  ) : (
                    <span />
                  )}
                  {currentIndex + 1 < lessons.length ? (
                    <Link
                      className="btn btn--secondary"
                      href={lessonHref(plan.slug, lessons[currentIndex + 1].slug)}
                    >
                      Next lesson
                      <ArrowRight size={14} />
                    </Link>
                  ) : (
                    <Link className="btn btn--secondary" href={planHref(plan.slug)}>
                      Back to plan
                    </Link>
                  )}
                </nav>
              </article>
            )}
          </div>
        </>
      )}
      <footer className="plan-attribution">
        <p>
          Lessons and study sequence by{' '}
          <a
            className="il"
            href={
              lesson
                ? `https://bibletalk.tv/${lesson.slug}`
                : plan
                  ? `https://bibletalk.tv/plans/${plan.slug}`
                  : 'https://bibletalk.tv/plans'
            }
            target="_blank"
            rel="noreferrer"
          >
            BibleTalk.tv
          </a>{' '}
          ·{' '}
          <a
            className="il"
            href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
            target="_blank"
            rel="noreferrer"
          >
            CC BY-NC-SA 4.0
          </a>
          . Lesson text is presented as plain text. Scripture quotations retain their source
          copyrights.
        </p>
        <p>
          Progress is stored on this browser, shared by anyone using it, and is included in manual
          study backups and optional account sync. Completion here does not award BibleTalk
          certificates.
        </p>
      </footer>
    </Page>
  )
}
StudyPlans.layout = [AppLayout]
