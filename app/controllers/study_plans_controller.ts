import { validReferences } from '#services/bible_reader'
import type { HttpContext } from '@adonisjs/core/http'
import { bibleTalk, validStudySlug } from '#services/bibletalk'
import type { PlanScope } from '../../shared/study_plans.js'

export default class StudyPlansController {
  async index({ inertia, params, response }: HttpContext) {
    const props = { references: [], plans: [], plan: null, lesson: null, error: null }
    try {
      const plans = await bibleTalk.plans()
      if (!params.plan) {
        // BibleTalk lists counts only in the individual plans. Keep the catalog usable
        // while the cached outlines load, even if one of them is unavailable.
        const scopes = inertia.defer(async () => {
          const result: Record<string, PlanScope> = {}
          await Promise.allSettled(
            plans.map(async ({ slug }) => {
              const { series } = await bibleTalk.plan(slug)
              const first = series[0]
              result[slug] = {
                seriesCount: series.length,
                lessonCount: series.reduce((count, item) => count + item.lessons.length, 0),
                firstSeries: first
                  ? { title: first.title, lessonCount: first.lessons.length }
                  : null,
              }
            })
          )
          return result
        })
        return inertia.render('study_plans', { ...props, plans, scopes })
      }
      if (!validStudySlug(params.plan) || !plans.some((plan) => plan.slug === params.plan)) {
        response.status(404)
        return inertia.render('study_plans', {
          ...props,
          plans,
          error: 'This study plan was not found.',
        })
      }
      const plan = await bibleTalk.plan(params.plan)
      if (!params.lesson) return inertia.render('study_plans', { ...props, plans, plan })
      if (
        !validStudySlug(params.lesson) ||
        !plan.series.some((series) =>
          series.lessons.some((lesson) => lesson.slug === params.lesson)
        )
      ) {
        response.status(404)
        return inertia.render('study_plans', {
          ...props,
          plans,
          plan,
          error: 'This lesson is not part of this plan.',
        })
      }
      try {
        const lesson = await bibleTalk.lesson(params.lesson)
        return inertia.render('study_plans', {
          ...props,
          plans,
          plan,
          lesson,
          references: validReferences([
            lesson.scripture,
            ...lesson.paragraphs,
            ...lesson.questions,
          ]),
        })
      } catch {
        response.status(503)
        return inertia.render('study_plans', {
          ...props,
          plans,
          plan,
          error: 'This lesson could not be loaded from BibleTalk.tv. Please try again.',
        })
      }
    } catch {
      response.status(503)
      return inertia.render('study_plans', {
        ...props,
        error: 'Study plans are temporarily unavailable. Please try again.',
      })
    }
  }
}
