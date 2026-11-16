import type { HttpContext } from '@adonisjs/core/http'
import { bibleTalk, validStudySlug } from '#services/bibletalk'

export default class StudyPlansController {
  async index({ inertia, params, response }: HttpContext) {
    const props = { plans: [], plan: null, lesson: null, error: null }
    try {
      const plans = await bibleTalk.plans()
      if (!params.plan) return inertia.render('study_plans', { ...props, plans })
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
        return inertia.render('study_plans', { ...props, plans, plan, lesson })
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
